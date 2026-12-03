package com.games.vendas.domain.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * RF0051 — entrada de itens de um jogo já cadastrado no estoque. RN0050: produto, quantidade, valor de custo,
 * fornecedor e data de entrada são obrigatórios; RN0061: quantidade maior que zero; RN0062: todo item tem
 * valor de custo; RNF0064: sem data de entrada não há registro.
 */
@Entity
@Table(name = "entrada_estoque")
public class EntradaEstoque {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "jogo_id", nullable = false)
    private Jogo jogo;

    @Column(nullable = false)
    private int quantidade;

    @Column(name = "valor_custo", nullable = false, precision = 10, scale = 2)
    private BigDecimal valorCusto;

    @Column(nullable = false, length = 150)
    private String fornecedor;

    @Column(name = "data_entrada", nullable = false)
    private LocalDate dataEntrada;

    /** Preço de venda do jogo depois desta entrada (RF0052 / RN0051). */
    @Column(name = "preco_venda_resultante", nullable = false, precision = 10, scale = 2)
    private BigDecimal precoVendaResultante;

    @Column(name = "data_registro", nullable = false)
    private LocalDateTime dataRegistro;

    protected EntradaEstoque() {}

    public EntradaEstoque(Jogo jogo, int quantidade, BigDecimal valorCusto, String fornecedor, LocalDate dataEntrada,
                          BigDecimal precoVendaResultante) {
        this.jogo = jogo;
        this.quantidade = quantidade;
        this.valorCusto = valorCusto;
        this.fornecedor = fornecedor;
        this.dataEntrada = dataEntrada;
        this.precoVendaResultante = precoVendaResultante;
        this.dataRegistro = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public Jogo getJogo() { return jogo; }
    public int getQuantidade() { return quantidade; }
    public BigDecimal getValorCusto() { return valorCusto; }
    public String getFornecedor() { return fornecedor; }
    public LocalDate getDataEntrada() { return dataEntrada; }
    public BigDecimal getPrecoVendaResultante() { return precoVendaResultante; }
    public LocalDateTime getDataRegistro() { return dataRegistro; }
}
