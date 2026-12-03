package com.games.vendas.adapter.in.web.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

/**
 * RF0011 / RF0014 — cadastro e alteração de jogo com todos os dados do RN0011 (mapeados de livro para jogo:
 * desenvolvedora = autor, distribuidora = editora, gênero = categoria, código do produto = ISBN e quantidade
 * de mídias = número de páginas). No cadastro, o valor de custo forma o preço pelo grupo de precificação
 * (RN0013); na alteração, o preço pode ser informado e passa pela validação da margem (RN0014).
 */
public record JogoRequest(
        @NotBlank(message = "Título é obrigatório")
        @Size(max = 200, message = "Título deve ter no máximo 200 caracteres")
        String titulo,

        @NotBlank(message = "Plataforma é obrigatória")
        String plataforma,

        @NotBlank(message = "Categoria principal (gênero) é obrigatória")
        String genero,

        List<String> categoriasAdicionais,

        @NotBlank(message = "Desenvolvedora (autor) é obrigatória")
        String desenvolvedora,

        @NotBlank(message = "Distribuidora (editora) é obrigatória")
        String distribuidora,

        @NotBlank(message = "Classificação indicativa é obrigatória")
        @Pattern(regexp = "L|10|12|14|16|18", message = "Classificação indicativa deve ser L, 10, 12, 14, 16 ou 18")
        String classificacaoIndicativa,

        @NotNull(message = "Ano é obrigatório")
        @Min(value = 1970, message = "Ano deve ser a partir de 1970")
        @Max(value = 2100, message = "Ano inválido")
        Integer ano,

        @NotBlank(message = "Edição é obrigatória")
        String edicao,

        @NotBlank(message = "Código do produto (ISBN do jogo) é obrigatório")
        String codigoProduto,

        @NotNull(message = "Quantidade de mídias (número de páginas do jogo) é obrigatória")
        @Min(value = 1, message = "Quantidade de mídias deve ser ao menos 1")
        Integer quantidadeMidias,

        @NotBlank(message = "Sinopse é obrigatória")
        @Size(max = 1000, message = "Sinopse deve ter no máximo 1000 caracteres")
        String sinopse,

        @NotNull(message = "Altura é obrigatória")
        @DecimalMin(value = "0.1", message = "Altura deve ser maior que zero")
        BigDecimal alturaCm,

        @NotNull(message = "Largura é obrigatória")
        @DecimalMin(value = "0.1", message = "Largura deve ser maior que zero")
        BigDecimal larguraCm,

        @NotNull(message = "Profundidade é obrigatória")
        @DecimalMin(value = "0.1", message = "Profundidade deve ser maior que zero")
        BigDecimal profundidadeCm,

        @NotNull(message = "Peso é obrigatório")
        @DecimalMin(value = "0.001", message = "Peso deve ser maior que zero")
        BigDecimal pesoKg,

        @NotBlank(message = "Código de barras é obrigatório")
        @Pattern(regexp = "\\d{8,14}", message = "Código de barras deve ter de 8 a 14 dígitos")
        String codigoBarras,

        @NotNull(message = "Grupo de precificação é obrigatório")
        Long grupoPrecificacaoId,

        /** Só no cadastro: valor de custo de referência para o preço inicial (RN0013). */
        @DecimalMin(value = "0.01", message = "Valor de custo deve ser maior que zero")
        BigDecimal valorCusto,

        /** Só na alteração: novo preço de venda (RN0014). Vazio mantém o preço atual. */
        @DecimalMin(value = "0.01", message = "Preço deve ser maior que zero")
        BigDecimal preco,

        /** RN0014 — justificativa do gerente de vendas para preço abaixo da margem. */
        String justificativaPreco
) {}
