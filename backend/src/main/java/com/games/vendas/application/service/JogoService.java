package com.games.vendas.application.service;

import com.games.cliente.application.exception.RecursoNaoEncontradoException;
import com.games.cliente.application.exception.RegraNegocioException;
import com.games.cliente.application.service.AuditoriaService;
import com.games.vendas.adapter.in.web.dto.request.JogoRequest;
import com.games.vendas.adapter.out.persistence.repository.GrupoPrecificacaoRepository;
import com.games.vendas.adapter.out.persistence.repository.JogoRepository;
import com.games.vendas.adapter.out.persistence.repository.SituacaoJogoRepository;
import com.games.vendas.domain.entity.GrupoPrecificacao;
import com.games.vendas.domain.entity.Jogo;
import com.games.vendas.domain.entity.SituacaoJogo;
import com.games.vendas.domain.enums.CategoriaAtivacao;
import com.games.vendas.domain.enums.CategoriaInativacao;
import jakarta.persistence.criteria.JoinType;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Cadastro de jogos (equivalente ao cadastro de livros do DRS): RF0011 cadastrar, RF0012 inativar, RF0014 alterar,
 * RF0015 consultar com filtros, RF0016 ativar; RNF0021 código único; RN0011 dados obrigatórios; RN0012 várias
 * categorias; RN0013 grupo de precificação; RN0014 margem de lucro; RN0015 e RN0017 motivo de inativação e
 * de ativação. O catálogo da loja e o ajuste manual de estoque continuam aqui.
 */
@Service
public class JogoService {

    public record JogoComDisponibilidade(Jogo jogo, int disponivel) {}

    /** RF0015 — filtros da consulta; todos opcionais e combináveis. */
    public record FiltroJogos(String codigo, String titulo, String plataforma, String categoria, String desenvolvedora,
                              String distribuidora, Integer ano, String edicao, String codigoProduto, String codigoBarras,
                              String classificacaoIndicativa, Long grupoPrecificacaoId, String situacao) {}

    private final JogoRepository repository;
    private final GrupoPrecificacaoRepository grupoRepository;
    private final SituacaoJogoRepository situacaoRepository;
    private final EstoqueService estoqueService;
    private final AuditoriaService auditoria;

    public JogoService(JogoRepository repository, GrupoPrecificacaoRepository grupoRepository,
                       SituacaoJogoRepository situacaoRepository, EstoqueService estoqueService, AuditoriaService auditoria) {
        this.repository = repository;
        this.grupoRepository = grupoRepository;
        this.situacaoRepository = situacaoRepository;
        this.estoqueService = estoqueService;
        this.auditoria = auditoria;
    }

    /** Catálogo da loja: a disponibilidade desconta os bloqueios de outros clientes (RN0044). */
    @Transactional(readOnly = true)
    public List<JogoComDisponibilidade> listarCatalogo(Long clienteId) {
        return repository.findByAtivoTrueOrderByTituloAsc().stream()
                .map(l -> new JogoComDisponibilidade(l, estoqueService.disponivelPara(l, clienteId)))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<JogoComDisponibilidade> listarEstoque() {
        return repository.findAllByOrderByTituloAsc().stream()
                .map(l -> new JogoComDisponibilidade(l, estoqueService.disponivelGeral(l)))
                .toList();
    }

    @Transactional(readOnly = true)
    public Jogo buscar(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Jogo não encontrado: id=" + id));
    }

    // ------------------------------------------------------------------ RF0011 — cadastrar

    @Transactional
    public Jogo cadastrar(JogoRequest req) {
        if (req.valorCusto() == null) {
            throw new RegraNegocioException("RN0013", "Informe o valor de custo: o preço de venda é calculado a partir dele e da margem do grupo de precificação.");
        }
        GrupoPrecificacao grupo = grupo(req.grupoPrecificacaoId());
        verificarCadastroUnico(req, null);
        Jogo jogo = new Jogo(req.titulo().trim(), req.plataforma(), req.genero(), req.desenvolvedora().trim(),
                req.distribuidora().trim(), req.classificacaoIndicativa(), req.ano(), req.codigoBarras(),
                grupo.precoDeVenda(req.valorCusto()), 0, req.pesoKg());
        jogo.definirCadastro(dados(req, grupo));
        jogo.definirValorCusto(req.valorCusto());
        jogo = repository.save(jogo);
        jogo.definirCodigo(codigoDoJogo(jogo.getId()));   // RNF0021
        jogo = repository.save(jogo);
        auditoria.registrar("Jogo", jogo.getId(), "INSERT", "admin", "Jogo cadastrado: " + jogo.getCodigo() + " "
                + jogo.getTitulo() + " (" + jogo.getPlataforma() + "), grupo " + grupo.getNome() + ", custo R$ "
                + req.valorCusto() + ", preço R$ " + jogo.getPreco());
        return jogo;
    }

    /** RNF0021 — código único do jogo, a partir do identificador gerado pelo banco. */
    public static String codigoDoJogo(Long id) {
        return String.format("JOG-%06d", id);
    }

    // ------------------------------------------------------------------ RF0014 — alterar

    /**
     * RF0014 — altera os dados cadastrais. RN0014: o preço só muda dentro da margem do grupo (maior custo + margem);
     * abaixo dela, só com o perfil de gerente de vendas e uma justificativa.
     */
    @Transactional
    public Jogo alterar(Long id, JogoRequest req, boolean gerenteVendas) {
        Jogo jogo = buscar(id);
        GrupoPrecificacao grupo = grupo(req.grupoPrecificacaoId());
        verificarCadastroUnico(req, id);
        BigDecimal precoAnterior = jogo.getPreco();
        BigDecimal novoPreco = req.preco() == null ? precoAnterior : req.preco();
        BigDecimal minimo = jogo.getValorCusto() == null ? null : grupo.precoDeVenda(jogo.getValorCusto());
        boolean abaixoDaMargem = minimo != null && novoPreco.compareTo(minimo) < 0;
        boolean precoOuGrupoMudou = novoPreco.compareTo(precoAnterior) != 0
                || jogo.getGrupoPrecificacao() == null || !jogo.getGrupoPrecificacao().getId().equals(grupo.getId());
        if (abaixoDaMargem && precoOuGrupoMudou) {
            if (!gerenteVendas) {
                throw new RegraNegocioException("RN0014", "O preço R$ " + moeda(novoPreco) + " fica abaixo da margem de lucro do grupo "
                        + grupo.getNome() + " (mínimo R$ " + moeda(minimo) + "). Só o gerente de vendas pode autorizar: "
                        + "escolha o perfil Gerente de vendas e informe a justificativa.");
            }
            if (req.justificativaPreco() == null || req.justificativaPreco().isBlank()) {
                throw new RegraNegocioException("RN0014", "Informe a justificativa da autorização do preço abaixo da margem de lucro.");
            }
        }
        jogo.definirCadastro(dados(req, grupo));
        jogo.definirPreco(novoPreco);
        jogo = repository.save(jogo);
        StringBuilder log = new StringBuilder("Jogo alterado: " + jogo.getCodigo() + " " + jogo.getTitulo());
        if (novoPreco.compareTo(precoAnterior) != 0) {
            log.append(", preço de R$ ").append(moeda(precoAnterior)).append(" para R$ ").append(moeda(novoPreco));
        }
        if (abaixoDaMargem && precoOuGrupoMudou) {
            log.append(" — abaixo da margem, autorizado pelo gerente de vendas: ").append(req.justificativaPreco().trim());
        }
        auditoria.registrar("Jogo", jogo.getId(), "UPDATE", gerenteVendas ? "gerente-vendas" : "admin", log.toString());
        return jogo;
    }

    // ------------------------------------------------------------------ RF0015 — consultar

    @Transactional(readOnly = true)
    public List<Jogo> consultar(FiltroJogos f) {
        Specification<Jogo> spec = Specification.where(null);
        spec = spec.and(igual("codigo", f.codigo()));
        spec = spec.and(contem("titulo", f.titulo()));
        spec = spec.and(igual("plataforma", f.plataforma()));
        spec = spec.and(contem("desenvolvedora", f.desenvolvedora()));
        spec = spec.and(contem("distribuidora", f.distribuidora()));
        spec = spec.and(contem("edicao", f.edicao()));
        spec = spec.and(contem("codigoProduto", f.codigoProduto()));
        spec = spec.and(contem("codigoBarras", f.codigoBarras()));
        spec = spec.and(igual("classificacaoIndicativa", f.classificacaoIndicativa()));
        if (f.ano() != null) {
            spec = spec.and((r, q, cb) -> cb.equal(r.get("ano"), f.ano()));
        }
        if (f.grupoPrecificacaoId() != null) {
            spec = spec.and((r, q, cb) -> cb.equal(r.get("grupoPrecificacao").get("id"), f.grupoPrecificacaoId()));
        }
        if (vazio(f.situacao()) == false) {
            boolean ativo = "ATIVO".equalsIgnoreCase(f.situacao().trim());
            spec = spec.and((r, q, cb) -> cb.equal(r.get("ativo"), ativo));
        }
        if (!vazio(f.categoria())) {   // RN0012 — vale a categoria principal ou qualquer adicional
            String categoria = f.categoria().trim().toLowerCase(Locale.ROOT);
            spec = spec.and((r, q, cb) -> {
                q.distinct(true);
                jakarta.persistence.criteria.Join<Jogo, String> adicionais = r.join("categoriasAdicionais", JoinType.LEFT);
                return cb.or(cb.equal(cb.lower(r.get("genero")), categoria), cb.equal(cb.lower(adicionais), categoria));
            });
        }
        return repository.findAll(spec, Sort.by("titulo", "plataforma"));
    }

    // ------------------------------------------------------------------ RF0012 / RF0016 — inativar e ativar

    /** RF0012 / RN0015 — inativação manual com categoria e justificativa. */
    @Transactional
    public Jogo inativar(Long id, String categoria, String justificativa) {
        Jogo jogo = buscar(id);
        if (!jogo.isAtivo()) {
            throw new RegraNegocioException("RF0012", "O jogo já está inativo.");
        }
        CategoriaInativacao cat = categoriaDe(CategoriaInativacao.class, categoria, "RN0015",
                "Informe a categoria da inativação.");
        String texto = justificativa(justificativa, "RN0015", "Informe a justificativa da inativação.");
        return registrarInativacao(jogo, cat.getDescricao(), texto, false);
    }

    /** RF0013 / RN0016 — usado pela inativação automática: categoria FORA DE MERCADO. */
    @Transactional
    public Jogo inativarAutomaticamente(Jogo jogo, String justificativa) {
        return registrarInativacao(jogo, CategoriaInativacao.FORA_DE_MERCADO.getDescricao(), justificativa, true);
    }

    private Jogo registrarInativacao(Jogo jogo, String categoria, String justificativa, boolean automatica) {
        jogo.inativar(categoria, justificativa);
        jogo = repository.save(jogo);
        situacaoRepository.save(new SituacaoJogo(jogo, SituacaoJogo.Tipo.INATIVACAO, categoria, justificativa, automatica));
        auditoria.registrar("Jogo", jogo.getId(), "UPDATE", automatica ? "sistema" : "admin",
                (automatica ? "Jogo inativado automaticamente: " : "Jogo inativado: ") + jogo.getCodigo() + " "
                        + jogo.getTitulo() + " — " + categoria + ": " + justificativa);
        return jogo;
    }

    /** RF0016 / RN0017 — ativação com categoria e justificativa. */
    @Transactional
    public Jogo ativar(Long id, String categoria, String justificativa) {
        Jogo jogo = buscar(id);
        if (jogo.isAtivo()) {
            throw new RegraNegocioException("RF0016", "O jogo já está ativo.");
        }
        CategoriaAtivacao cat = categoriaDe(CategoriaAtivacao.class, categoria, "RN0017", "Informe a categoria da ativação.");
        String texto = justificativa(justificativa, "RN0017", "Informe a justificativa da ativação.");
        jogo.ativar();
        jogo = repository.save(jogo);
        situacaoRepository.save(new SituacaoJogo(jogo, SituacaoJogo.Tipo.ATIVACAO, cat.getDescricao(), texto, false));
        auditoria.registrar("Jogo", jogo.getId(), "UPDATE", "admin",
                "Jogo ativado: " + jogo.getCodigo() + " " + jogo.getTitulo() + " — " + cat.getDescricao() + ": " + texto);
        return jogo;
    }

    @Transactional(readOnly = true)
    public List<SituacaoJogo> historicoSituacao(Long id) {
        buscar(id);
        return situacaoRepository.findByJogoIdOrderByDataDescIdDesc(id);
    }

    // ------------------------------------------------------------------ ajuste manual de estoque (existente)

    @Transactional
    public Jogo ajustarEstoque(Long id, int novoEstoque) {
        Jogo jogo = buscar(id);
        int anterior = jogo.getEstoque();
        jogo.ajustarEstoque(novoEstoque);
        jogo = repository.save(jogo);
        auditoria.registrar("Jogo", jogo.getId(), "UPDATE", "admin",
                "Estoque de " + jogo.getTitulo() + " ajustado de " + anterior + " para " + novoEstoque);
        return jogo;
    }

    // ------------------------------------------------------------------ apoio

    private GrupoPrecificacao grupo(Long id) {
        return grupoRepository.findById(id)
                .orElseThrow(() -> new RegraNegocioException("RN0013", "Grupo de precificação não encontrado: id=" + id));
    }

    /** RF0011 — cadastro único: o código de barras não se repete, nem o título na mesma plataforma e edição. */
    private void verificarCadastroUnico(JogoRequest req, Long idAtual) {
        for (Jogo outro : repository.findAll()) {
            if (outro.getId().equals(idAtual)) continue;
            if (req.codigoBarras().equals(outro.getCodigoBarras())) {
                throw new RegraNegocioException("RF0011", "Já existe um jogo com o código de barras " + req.codigoBarras()
                        + " (" + outro.getCodigo() + ").");
            }
            if (outro.getTitulo().equalsIgnoreCase(req.titulo().trim()) && outro.getPlataforma().equals(req.plataforma())
                    && req.edicao().trim().equalsIgnoreCase(outro.getEdicao() == null ? "" : outro.getEdicao())) {
                throw new RegraNegocioException("RF0011", "Este jogo já está cadastrado para " + req.plataforma()
                        + " na edição " + req.edicao().trim() + " (" + outro.getCodigo() + ").");
            }
        }
    }

    private static Jogo.DadosCadastro dados(JogoRequest r, GrupoPrecificacao grupo) {
        Set<String> adicionais = new LinkedHashSet<>();
        if (r.categoriasAdicionais() != null) {
            r.categoriasAdicionais().stream().filter(c -> c != null && !c.isBlank()).map(String::trim).forEach(adicionais::add);
        }
        return new Jogo.DadosCadastro(r.titulo().trim(), r.plataforma(), r.genero(), adicionais, r.desenvolvedora().trim(),
                r.distribuidora().trim(), r.classificacaoIndicativa(), r.ano(), r.edicao().trim(), r.codigoProduto().trim(),
                r.quantidadeMidias(), r.sinopse().trim(), r.alturaCm(), r.larguraCm(), r.profundidadeCm(), r.pesoKg(),
                r.codigoBarras(), grupo);
    }

    private static <E extends Enum<E>> E categoriaDe(Class<E> tipo, String valor, String regra, String mensagem) {
        if (vazio(valor)) {
            throw new RegraNegocioException(regra, mensagem);
        }
        return Arrays.stream(tipo.getEnumConstants()).filter(e -> e.name().equalsIgnoreCase(valor.trim())).findFirst()
                .orElseThrow(() -> new RegraNegocioException(regra, "Categoria inválida: " + valor));
    }

    private static String justificativa(String texto, String regra, String mensagem) {
        if (vazio(texto) || texto.trim().length() < 5) {
            throw new RegraNegocioException(regra, mensagem + " (mínimo de 5 caracteres)");
        }
        return texto.trim();
    }

    private static Specification<Jogo> contem(String campo, String valor) {
        if (vazio(valor)) return null;
        String termo = "%" + valor.trim().toLowerCase(Locale.ROOT) + "%";
        return (r, q, cb) -> cb.like(cb.lower(r.get(campo)), termo);
    }

    private static Specification<Jogo> igual(String campo, String valor) {
        if (vazio(valor)) return null;
        return (r, q, cb) -> cb.equal(cb.lower(r.get(campo)), valor.trim().toLowerCase(Locale.ROOT));
    }

    private static boolean vazio(String s) {
        return s == null || s.isBlank();
    }

    static String moeda(BigDecimal v) {
        return String.format(new Locale("pt", "BR"), "%,.2f", v);
    }
}
