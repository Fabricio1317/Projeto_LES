package com.games.vendas.adapter.in.web.dto.response;

import com.games.vendas.domain.entity.EntradaEstoque;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record EntradaEstoqueResponse(Long id, Long jogoId, int quantidade, BigDecimal valorCusto, String fornecedor,
                                     LocalDate dataEntrada, BigDecimal precoVendaResultante, LocalDateTime dataRegistro) {
    public static EntradaEstoqueResponse from(EntradaEstoque e) {
        return new EntradaEstoqueResponse(e.getId(), e.getJogo().getId(), e.getQuantidade(), e.getValorCusto(),
                e.getFornecedor(), e.getDataEntrada(), e.getPrecoVendaResultante(), e.getDataRegistro());
    }
}
