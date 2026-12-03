package com.games.vendas.domain.enums;

/** RN0015 / RN0016 — categorias de inativação de um jogo; a automática é sempre FORA DE MERCADO. */
public enum CategoriaInativacao {
    FORA_DE_MERCADO("FORA DE MERCADO"),
    DESCONTINUADO("DESCONTINUADO PELA DISTRIBUIDORA"),
    PROBLEMA_DE_QUALIDADE("PROBLEMA DE QUALIDADE"),
    CADASTRO_INCORRETO("CADASTRO INCORRETO"),
    OUTRO("OUTRO");

    private final String descricao;

    CategoriaInativacao(String descricao) { this.descricao = descricao; }

    public String getDescricao() { return descricao; }
}
