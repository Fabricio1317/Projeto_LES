package com.games.vendas.adapter.in.web.dto.response;

import com.games.vendas.domain.entity.SituacaoJogo;

import java.time.LocalDateTime;

public record SituacaoJogoResponse(Long id, String tipo, String categoria, String justificativa, boolean automatica,
                                   LocalDateTime data) {
    public static SituacaoJogoResponse from(SituacaoJogo s) {
        return new SituacaoJogoResponse(s.getId(), s.getTipo().name(), s.getCategoria(), s.getJustificativa(),
                s.isAutomatica(), s.getData());
    }
}
