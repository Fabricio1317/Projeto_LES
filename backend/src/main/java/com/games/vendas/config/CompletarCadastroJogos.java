package com.games.vendas.config;

import com.games.vendas.adapter.out.persistence.repository.EntradaEstoqueRepository;
import com.games.vendas.adapter.out.persistence.repository.GrupoPrecificacaoRepository;
import com.games.vendas.adapter.out.persistence.repository.JogoRepository;
import com.games.vendas.adapter.out.persistence.repository.ParametroSistemaRepository;
import com.games.vendas.application.service.JogoService;
import com.games.vendas.application.service.ParametroService;
import com.games.vendas.domain.entity.EntradaEstoque;
import com.games.vendas.domain.entity.GrupoPrecificacao;
import com.games.vendas.domain.entity.Jogo;
import com.games.vendas.domain.entity.ParametroSistema;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * RNF0013 — completa o cadastro dos jogos da carga inicial com os dados do RN0011 que o catálogo original não
 * tinha (código RNF0021, edição, código do produto, quantidade de mídias, sinopse, dimensões, grupo de
 * precificação, custo e código de barras das versões sem código) e registra a entrada inicial de estoque de cada
 * versão (RF0051). Os grupos de precificação e os parâmetros da inativação automática também nascem aqui.
 * Só mexe no que falta, então é seguro a cada subida. Os códigos do produto e os códigos de barras gerados aqui
 * são de demonstração.
 */
@Component
public class CompletarCadastroJogos {

    static final String LANCAMENTOS = "Lançamentos";
    static final String CATALOGO = "Catálogo";
    static final String INDEPENDENTES = "Independentes";

    /** Data da entrada inicial do estoque da carga: antes do histórico de vendas (nov/2025 em diante). */
    static final LocalDate DATA_ENTRADA_INICIAL = LocalDate.of(2025, 10, 1);

    /** RN0012 — categorias adicionais de alguns jogos do catálogo inicial. */
    private static final Map<String, List<String>> CATEGORIAS_ADICIONAIS = Map.ofEntries(
            Map.entry("Elden Ring", List.of("Ação")),
            Map.entry("Minecraft", List.of("Aventura")),
            Map.entry("Hogwarts Legacy", List.of("RPG")),
            Map.entry("God of War Ragnarök", List.of("Aventura")),
            Map.entry("Cyberpunk 2077", List.of("Tiro")),
            Map.entry("Hollow Knight", List.of("Aventura")),
            Map.entry("The Legend of Zelda: Tears of the Kingdom", List.of("RPG")),
            Map.entry("Red Dead Redemption 2", List.of("Aventura", "Tiro")));

    private final JogoRepository jogoRepository;
    private final GrupoPrecificacaoRepository grupoRepository;
    private final EntradaEstoqueRepository entradaRepository;
    private final ParametroSistemaRepository parametroRepository;

    public CompletarCadastroJogos(JogoRepository jogoRepository, GrupoPrecificacaoRepository grupoRepository,
                                  EntradaEstoqueRepository entradaRepository, ParametroSistemaRepository parametroRepository) {
        this.jogoRepository = jogoRepository;
        this.grupoRepository = grupoRepository;
        this.entradaRepository = entradaRepository;
        this.parametroRepository = parametroRepository;
    }

    public void executar() {
        parametro(ParametroSistema.INATIVACAO_VALOR_MINIMO_VENDAS, ParametroService.INATIVACAO_VALOR_MINIMO_PADRAO,
                "Valor mínimo (R$) de vendas no período para um jogo sem estoque continuar ativo (RF0013)");
        parametro(ParametroSistema.INATIVACAO_PERIODO_DIAS, ParametroService.INATIVACAO_PERIODO_DIAS_PADRAO,
                "Período, em dias, das vendas somadas na inativação automática de jogos (RF0013)");
        GrupoPrecificacao independentes = grupo(INDEPENDENTES, "25.00", "Jogos independentes e de preço baixo (até R$ 79,90)");
        GrupoPrecificacao catalogo = grupo(CATALOGO, "35.00", "Jogos de catálogo, lançados antes de 2024");
        GrupoPrecificacao lancamentos = grupo(LANCAMENTOS, "45.00", "Lançamentos (2024 em diante)");

        Set<String> barrasUsados = new HashSet<>();
        List<Jogo> jogos = jogoRepository.findAll();
        jogos.forEach(j -> { if (j.getCodigoBarras() != null) barrasUsados.add(j.getCodigoBarras()); });
        for (Jogo jogo : jogos) {
            if (jogo.getCodigo() != null && jogo.getGrupoPrecificacao() != null) continue;
            GrupoPrecificacao grupo = jogo.getAno() != null && jogo.getAno() >= 2024 ? lancamentos
                    : jogo.getPreco().compareTo(new BigDecimal("79.90")) <= 0 ? independentes : catalogo;
            String barras = jogo.getCodigoBarras() != null ? jogo.getCodigoBarras() : ean13Demonstracao(jogo.getId(), barrasUsados);
            barrasUsados.add(barras);
            BigDecimal[] dimensoes = dimensoesDaCaixa(jogo.getPlataforma());
            jogo.definirCadastro(new Jogo.DadosCadastro(jogo.getTitulo(), jogo.getPlataforma(), jogo.getGenero(),
                    new LinkedHashSet<>(CATEGORIAS_ADICIONAIS.getOrDefault(jogo.getTitulo(), List.of())),
                    jogo.getDesenvolvedora(), jogo.getDistribuidora() == null ? jogo.getDesenvolvedora() : jogo.getDistribuidora(),
                    jogo.getClassificacaoIndicativa(), jogo.getAno(), "Standard", codigoProduto(jogo), 1, sinopse(jogo),
                    dimensoes[0], dimensoes[1], dimensoes[2], jogo.getPesoKg(), barras, grupo));
            // custo que, com a margem do grupo, não passa do preço do catálogo: o preço atual fica dentro da margem (RN0014)
            BigDecimal custo = jogo.getPreco().divide(BigDecimal.ONE.add(grupo.getMargemLucro().movePointLeft(2)), 2, RoundingMode.DOWN);
            jogo.definirValorCusto(custo);
            jogo = jogoRepository.save(jogo);
            jogo.definirCodigo(JogoService.codigoDoJogo(jogo.getId()));
            jogo = jogoRepository.save(jogo);
            if (jogo.getEstoque() > 0 && !entradaRepository.existsByJogoId(jogo.getId())) {
                entradaRepository.save(new EntradaEstoque(jogo, jogo.getEstoque(), custo, jogo.getDistribuidora(),
                        DATA_ENTRADA_INICIAL, jogo.getPreco()));
            }
        }
    }

    private void parametro(String chave, String valor, String descricao) {
        if (!parametroRepository.existsById(chave)) {
            parametroRepository.save(new ParametroSistema(chave, valor, descricao));
        }
    }

    private GrupoPrecificacao grupo(String nome, String margem, String descricao) {
        return grupoRepository.findByNomeIgnoreCase(nome)
                .orElseGet(() -> grupoRepository.save(new GrupoPrecificacao(nome, new BigDecimal(margem), descricao)));
    }

    /** Caixa de mídia física de cada plataforma: altura × largura × profundidade, em centímetros. */
    static BigDecimal[] dimensoesDaCaixa(String plataforma) {
        return switch (plataforma) {
            case "Nintendo Switch" -> new BigDecimal[]{new BigDecimal("17.00"), new BigDecimal("10.50"), new BigDecimal("1.10")};
            case "Xbox Series X|S" -> new BigDecimal[]{new BigDecimal("18.40"), new BigDecimal("13.50"), new BigDecimal("1.50")};
            case "PC" -> new BigDecimal[]{new BigDecimal("19.00"), new BigDecimal("13.50"), new BigDecimal("1.50")};
            default -> new BigDecimal[]{new BigDecimal("17.00"), new BigDecimal("13.50"), new BigDecimal("1.50")};
        };
    }

    /** Código do produto na plataforma (o "ISBN" do jogo), no formato de cada loja; valores de demonstração. */
    static String codigoProduto(Jogo jogo) {
        String prefixo = switch (jogo.getPlataforma()) {
            case "PlayStation 5" -> "PPSA-";
            case "Xbox Series X|S" -> "XBXS-";
            case "Nintendo Switch" -> "HAC-";
            default -> "PC-";
        };
        return prefixo + String.format("%05d", jogo.getId());
    }

    static String sinopse(Jogo jogo) {
        String base = jogo.getTitulo() + " é um jogo de " + jogo.getGenero().toLowerCase() + " da " + jogo.getDesenvolvedora()
                + (jogo.getAno() == null ? "" : ", lançado em " + jogo.getAno()) + ", nesta versão para " + jogo.getPlataforma() + ".";
        return jogo.getCaracteristicas() == null ? base : base + " Destaques: " + jogo.getCaracteristicas() + ".";
    }

    /** EAN-13 de demonstração com o prefixo do Brasil (789) e dígito verificador válido. */
    static String ean13Demonstracao(Long id, Set<String> usados) {
        long semente = id;
        while (true) {
            String doze = "789" + String.format("%09d", semente);
            int soma = 0;
            for (int i = 0; i < 12; i++) {
                soma += (doze.charAt(i) - '0') * (i % 2 == 0 ? 1 : 3);
            }
            String ean = doze + ((10 - soma % 10) % 10);
            if (!usados.contains(ean)) return ean;
            semente += 100000;
        }
    }
}
