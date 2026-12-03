package com.games.vendas.domain.enums;

/** RN0017 — categorias de ativação de um jogo. */
public enum CategoriaAtivacao {
    RETORNO_AO_MERCADO("RETORNO AO MERCADO"),
    REPOSICAO_DE_ESTOQUE("REPOSIÇÃO DE ESTOQUE"),
    CADASTRO_CORRIGIDO("CADASTRO CORRIGIDO"),
    OUTRO("OUTRO");

    private final String descricao;

    CategoriaAtivacao(String descricao) { this.descricao = descricao; }

    public String getDescricao() { return descricao; }
}
