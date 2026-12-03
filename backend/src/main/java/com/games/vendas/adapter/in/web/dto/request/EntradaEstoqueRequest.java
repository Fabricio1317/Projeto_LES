package com.games.vendas.adapter.in.web.dto.request;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * RF0051 — entrada de itens no estoque. As validações (RN0050, RN0061, RN0062 e RNF0064) ficam no serviço,
 * para a resposta trazer o código da regra violada.
 */
public record EntradaEstoqueRequest(Integer quantidade, BigDecimal valorCusto, String fornecedor, LocalDate dataEntrada) {}
