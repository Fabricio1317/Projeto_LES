package com.games.vendas.adapter.in.web.dto.request;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

/** RN0013 — nova margem de lucro (%) de um grupo de precificação. */
public record MargemRequest(
        @NotNull(message = "Margem de lucro é obrigatória")
        @DecimalMin(value = "0.01", message = "A margem de lucro deve ser maior que zero")
        @DecimalMax(value = "300", message = "A margem de lucro deve ser de no máximo 300%")
        BigDecimal margemLucro
) {}
