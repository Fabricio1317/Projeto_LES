package com.games.vendas.domain.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.BatchSize;

import java.math.BigDecimal;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Produto vendido na loja Nexus (equivalente ao "livro" do DRS). Mapeamento dos dados do RN0011:
 * autor → desenvolvedora, editora → distribuidora, categoria → gênero (principal) e categorias adicionais,
 * ISBN → código do produto na plataforma, número de páginas → quantidade de mídias (discos ou cartuchos).
 * Ano, título, edição, sinopse, dimensões, grupo de precificação e código de barras têm o mesmo nome.
 */
@Entity
@Table(name = "jogo")
public class Jogo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String titulo;

    @Column(nullable = false, length = 50)
    private String plataforma;

    /** Gênero do jogo (equivalente à "categoria" do DRS). */
    @Column(nullable = false, length = 60)
    private String genero;

    @Column(nullable = false, length = 150)
    private String desenvolvedora;

    @Column(length = 150)
    private String distribuidora;

    /** Classificação indicativa brasileira: L, 10, 12, 14, 16 ou 18. */
    @Column(name = "classificacao_indicativa", nullable = false, length = 2)
    private String classificacaoIndicativa;

    private Integer ano;

    @Column(name = "codigo_barras", length = 20)
    private String codigoBarras;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal preco;

    /** Quantidade física em estoque; só diminui quando a compra é efetivada (RN0028 / RF0053). */
    @Column(nullable = false)
    private int estoque;

    @Column(name = "peso_kg", nullable = false, precision = 6, scale = 3)
    private BigDecimal pesoKg;

    @Column(nullable = false)
    private boolean ativo = true;

    /** RNF0021 — código único do jogo no sistema (ex.: JOG-000123), gerado no cadastro. */
    @Column(unique = true, length = 20)
    private String codigo;

    /** RN0011 — edição (ex.: Standard, Deluxe, Game of the Year). */
    @Column(length = 60)
    private String edicao;

    /** RN0011 — código do produto na plataforma (equivale ao ISBN do livro). */
    @Column(name = "codigo_produto", length = 30)
    private String codigoProduto;

    /** RN0011 — quantidade de mídias da caixa, discos ou cartuchos (equivale ao número de páginas). */
    @Column(name = "quantidade_midias")
    private Integer quantidadeMidias;

    @Column(length = 1000)
    private String sinopse;

    /** RN0011 — dimensões da caixa em centímetros (o peso fica em pesoKg). */
    @Column(name = "altura_cm", precision = 6, scale = 2)
    private BigDecimal alturaCm;

    @Column(name = "largura_cm", precision = 6, scale = 2)
    private BigDecimal larguraCm;

    @Column(name = "profundidade_cm", precision = 6, scale = 2)
    private BigDecimal profundidadeCm;

    /** RN0013 — grupo de precificação: a margem de lucro aplicada sobre o valor de custo. */
    @ManyToOne
    @JoinColumn(name = "grupo_precificacao_id")
    private GrupoPrecificacao grupoPrecificacao;

    /** RN0051 / RN0062 — maior valor de custo registrado; é a base do preço de venda (RF0052). */
    @Column(name = "valor_custo", precision = 10, scale = 2)
    private BigDecimal valorCusto;

    /** RN0012 — categorias além da principal (o gênero), para o jogo aparecer em mais de uma categoria. */
    @ElementCollection
    @BatchSize(size = 100)
    @CollectionTable(name = "jogo_categoria", joinColumns = @JoinColumn(name = "jogo_id"))
    @Column(name = "categoria", length = 60)
    private Set<String> categoriasAdicionais = new LinkedHashSet<>();

    /** RN0015 / RN0016 — categoria e justificativa da inativação em vigor (vazias quando ativo). */
    @Column(name = "categoria_inativacao", length = 40)
    private String categoriaInativacao;

    @Column(name = "justificativa_inativacao", length = 300)
    private String justificativaInativacao;

    /** RNF0044 — o que o jogo oferece (ex.: "construir e criar, liberdade total"), usado pelo assistente. */
    @Column(length = 300)
    private String caracteristicas;

    protected Jogo() {}

    public Jogo(String titulo, String plataforma, String genero, String desenvolvedora, String distribuidora,
                String classificacaoIndicativa, Integer ano, String codigoBarras, BigDecimal preco,
                int estoque, BigDecimal pesoKg) {
        this.titulo = titulo;
        this.plataforma = plataforma;
        this.genero = genero;
        this.desenvolvedora = desenvolvedora;
        this.distribuidora = distribuidora;
        this.classificacaoIndicativa = classificacaoIndicativa;
        this.ano = ano;
        this.codigoBarras = codigoBarras;
        this.preco = preco;
        this.estoque = estoque;
        this.pesoKg = pesoKg;
        this.ativo = true;
    }

    /** RF0053 — baixa no estoque do total de itens vendidos. */
    public void darBaixa(int quantidade) {
        if (quantidade > estoque) {
            throw new IllegalStateException("Estoque insuficiente para dar baixa em " + titulo);
        }
        this.estoque -= quantidade;
    }

    /** RF0054 — reentrada no estoque dos itens devolvidos em uma troca. */
    public void darReentrada(int quantidade) {
        this.estoque += quantidade;
    }

    public void ajustarEstoque(int novoEstoque) {
        this.estoque = novoEstoque;
    }

    /** Dados cadastrais do RN0011 (RF0011 no cadastro e RF0014 na alteração). */
    public record DadosCadastro(String titulo, String plataforma, String genero, Set<String> categoriasAdicionais,
                                String desenvolvedora, String distribuidora, String classificacaoIndicativa,
                                Integer ano, String edicao, String codigoProduto, Integer quantidadeMidias,
                                String sinopse, BigDecimal alturaCm, BigDecimal larguraCm, BigDecimal profundidadeCm,
                                BigDecimal pesoKg, String codigoBarras, GrupoPrecificacao grupoPrecificacao) {}

    public void definirCadastro(DadosCadastro d) {
        this.titulo = d.titulo();
        this.plataforma = d.plataforma();
        this.genero = d.genero();
        this.categoriasAdicionais.clear();
        if (d.categoriasAdicionais() != null) {
            d.categoriasAdicionais().stream().filter(c -> !c.equalsIgnoreCase(d.genero())).forEach(this.categoriasAdicionais::add);
        }
        this.desenvolvedora = d.desenvolvedora();
        this.distribuidora = d.distribuidora();
        this.classificacaoIndicativa = d.classificacaoIndicativa();
        this.ano = d.ano();
        this.edicao = d.edicao();
        this.codigoProduto = d.codigoProduto();
        this.quantidadeMidias = d.quantidadeMidias();
        this.sinopse = d.sinopse();
        this.alturaCm = d.alturaCm();
        this.larguraCm = d.larguraCm();
        this.profundidadeCm = d.profundidadeCm();
        this.pesoKg = d.pesoKg();
        this.codigoBarras = d.codigoBarras();
        this.grupoPrecificacao = d.grupoPrecificacao();
    }

    public void definirCodigo(String codigo) { this.codigo = codigo; }

    public void definirPreco(BigDecimal preco) { this.preco = preco; }

    public void definirValorCusto(BigDecimal valorCusto) { this.valorCusto = valorCusto; }

    /** RN0014 — menor preço permitido sem autorização do gerente: maior custo + margem do grupo. */
    public BigDecimal precoMinimoPelaMargem() {
        return grupoPrecificacao == null || valorCusto == null ? null : grupoPrecificacao.precoDeVenda(valorCusto);
    }

    /**
     * RF0051 / RN0051 / RF0052 — entrada de itens no estoque. Se o custo da entrada passa o maior custo já
     * registrado, ele vira a base e o preço de venda é recalculado pelo grupo; assim todos os itens do jogo
     * continuam com o mesmo preço, calculado sobre o maior custo.
     */
    public void registrarEntrada(int quantidade, BigDecimal custoDaEntrada) {
        this.estoque += quantidade;
        if (valorCusto == null || custoDaEntrada.compareTo(valorCusto) > 0) {
            this.valorCusto = custoDaEntrada;
            if (grupoPrecificacao != null) {
                this.preco = grupoPrecificacao.precoDeVenda(valorCusto);
            }
        }
    }

    /** RF0012 / RF0013 — inativação com categoria e justificativa (RN0015 / RN0016). */
    public void inativar(String categoria, String justificativa) {
        this.ativo = false;
        this.categoriaInativacao = categoria;
        this.justificativaInativacao = justificativa;
    }

    /** RF0016 — ativação (o motivo fica no histórico, RN0017). */
    public void ativar() {
        this.ativo = true;
        this.categoriaInativacao = null;
        this.justificativaInativacao = null;
    }

    /** RN0012 — categoria principal (gênero) seguida das adicionais. */
    public java.util.List<String> todasAsCategorias() {
        java.util.List<String> todas = new java.util.ArrayList<>();
        todas.add(genero);
        todas.addAll(categoriasAdicionais);
        return todas;
    }

    public void definirCaracteristicas(String caracteristicas) {
        this.caracteristicas = caracteristicas;
    }

    public String getCaracteristicas() { return caracteristicas; }

    public Long getId() { return id; }
    public String getTitulo() { return titulo; }
    public String getPlataforma() { return plataforma; }
    public String getGenero() { return genero; }
    public String getDesenvolvedora() { return desenvolvedora; }
    public String getDistribuidora() { return distribuidora; }
    public String getClassificacaoIndicativa() { return classificacaoIndicativa; }
    public Integer getAno() { return ano; }
    public String getCodigoBarras() { return codigoBarras; }
    public BigDecimal getPreco() { return preco; }
    public int getEstoque() { return estoque; }
    public BigDecimal getPesoKg() { return pesoKg; }
    public boolean isAtivo() { return ativo; }
    public String getCodigo() { return codigo; }
    public String getEdicao() { return edicao; }
    public String getCodigoProduto() { return codigoProduto; }
    public Integer getQuantidadeMidias() { return quantidadeMidias; }
    public String getSinopse() { return sinopse; }
    public BigDecimal getAlturaCm() { return alturaCm; }
    public BigDecimal getLarguraCm() { return larguraCm; }
    public BigDecimal getProfundidadeCm() { return profundidadeCm; }
    public GrupoPrecificacao getGrupoPrecificacao() { return grupoPrecificacao; }
    public BigDecimal getValorCusto() { return valorCusto; }
    public Set<String> getCategoriasAdicionais() { return categoriasAdicionais; }
    public String getCategoriaInativacao() { return categoriaInativacao; }
    public String getJustificativaInativacao() { return justificativaInativacao; }
}
