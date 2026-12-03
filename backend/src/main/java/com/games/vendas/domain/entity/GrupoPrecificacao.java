package com.games.vendas.domain.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * RN0013 / RF0052 — grupo de precificação: a margem de lucro (em %) que forma o preço de venda a partir do
 * valor de custo do jogo. Preço de venda = maior valor de custo × (1 + margem / 100).
 */
@Entity
@Table(name = "grupo_precificacao")
public class GrupoPrecificacao {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 60)
    private String nome;

    /** Margem de lucro em percentual (ex.: 40.00 = 40%). */
    @Column(name = "margem_lucro", nullable = false, precision = 5, scale = 2)
    private BigDecimal margemLucro;

    @Column(length = 200)
    private String descricao;

    protected GrupoPrecificacao() {}

    public GrupoPrecificacao(String nome, BigDecimal margemLucro, String descricao) {
        this.nome = nome;
        this.margemLucro = margemLucro;
        this.descricao = descricao;
    }

    /** RF0052 — valor de venda = valor de custo + o percentual do grupo, arredondado ao centavo. */
    public BigDecimal precoDeVenda(BigDecimal valorCusto) {
        return valorCusto.multiply(BigDecimal.ONE.add(margemLucro.movePointLeft(2))).setScale(2, RoundingMode.HALF_UP);
    }

    public void alterarMargem(BigDecimal novaMargem) {
        this.margemLucro = novaMargem;
    }

    public Long getId() { return id; }
    public String getNome() { return nome; }
    public BigDecimal getMargemLucro() { return margemLucro; }
    public String getDescricao() { return descricao; }
}
