package com.games.vendas.domain.enums;

/**
 * Perfis de acesso. Como o sistema não tem autenticação, a tela informa o perfil
 * escolhido no cabeçalho {@code X-Perfil} de cada requisição. O gerente de vendas tem o acesso do
 * administrador e, além dele, autoriza preço de jogo abaixo da margem do grupo de precificação (RN0014).
 */
public enum PerfilUsuario {
    CLIENTE,
    ADMINISTRADOR,
    GERENTE_VENDAS;

    public static final String CABECALHO = "X-Perfil";

    /** Perfis com acesso às rotas do administrador. */
    public static boolean administrativo(String perfil) {
        return ADMINISTRADOR.name().equalsIgnoreCase(perfil) || GERENTE_VENDAS.name().equalsIgnoreCase(perfil);
    }
}
