package com.games.vendas.adapter.in.web.dto.response;

import com.games.vendas.domain.entity.GrupoPrecificacao;

import java.math.BigDecimal;

public record GrupoPrecificacaoResponse(Long id, String nome, BigDecimal margemLucro, String descricao) {
    public static GrupoPrecificacaoResponse from(GrupoPrecificacao g) {
        return new GrupoPrecificacaoResponse(g.getId(), g.getNome(), g.getMargemLucro(), g.getDescricao());
    }
}
