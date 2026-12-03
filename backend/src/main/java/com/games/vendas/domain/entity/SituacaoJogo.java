package com.games.vendas.domain.entity;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/**
 * Histórico de ativações e inativações de um jogo: RN0015 (inativação manual com justificativa e categoria),
 * RN0016 (inativação automática categorizada como FORA DE MERCADO) e RN0017 (ativação com justificativa e
 * categoria).
 */
@Entity
@Table(name = "situacao_jogo")
public class SituacaoJogo {

    public enum Tipo { ATIVACAO, INATIVACAO }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "jogo_id", nullable = false)
    private Jogo jogo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private Tipo tipo;

    @Column(nullable = false, length = 40)
    private String categoria;

    @Column(nullable = false, length = 300)
    private String justificativa;

    @Column(nullable = false)
    private boolean automatica;

    @Column(nullable = false)
    private LocalDateTime data;

    protected SituacaoJogo() {}

    public SituacaoJogo(Jogo jogo, Tipo tipo, String categoria, String justificativa, boolean automatica) {
        this.jogo = jogo;
        this.tipo = tipo;
        this.categoria = categoria;
        this.justificativa = justificativa;
        this.automatica = automatica;
        this.data = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public Jogo getJogo() { return jogo; }
    public Tipo getTipo() { return tipo; }
    public String getCategoria() { return categoria; }
    public String getJustificativa() { return justificativa; }
    public boolean isAutomatica() { return automatica; }
    public LocalDateTime getData() { return data; }
}
