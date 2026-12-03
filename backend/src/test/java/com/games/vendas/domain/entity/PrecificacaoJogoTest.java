package com.games.vendas.domain.entity;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Regras de precificação do jogo (RN0012, RN0013, RN0014, RF0051, RN0051 e RF0052):
 * preço de venda = maior valor de custo × (1 + margem do grupo), arredondado ao centavo.
 */
class PrecificacaoJogoTest {

    private static Jogo jogo(GrupoPrecificacao grupo, String custo, String preco, int estoque) {
        Jogo j = new Jogo("Hollow Knight", "PC", "Metroidvania", "Team Cherry", "Team Cherry", "10", 2017,
                "7891234567895", new BigDecimal(preco), estoque, new BigDecimal("0.150"));
        j.definirCadastro(new Jogo.DadosCadastro("Hollow Knight", "PC", "Metroidvania", java.util.Set.of("Ação"),
                "Team Cherry", "Team Cherry", "10", 2017, "Standard", "PC-00001", 1, "Sinopse", new BigDecimal("19"),
                new BigDecimal("13.5"), new BigDecimal("1.4"), new BigDecimal("0.150"), "7891234567895", grupo));
        j.definirValorCusto(new BigDecimal(custo));
        return j;
    }

    @Test
    @DisplayName("RN0013 — preço de venda = custo + margem do grupo, arredondado ao centavo")
    void precoDeVendaPelaMargemDoGrupo() {
        GrupoPrecificacao catalogo = new GrupoPrecificacao("Catálogo", new BigDecimal("35.00"), null);
        GrupoPrecificacao independentes = new GrupoPrecificacao("Independentes", new BigDecimal("25.00"), null);

        assertThat(catalogo.precoDeVenda(new BigDecimal("100.00"))).isEqualByComparingTo("135.00");
        assertThat(independentes.precoDeVenda(new BigDecimal("59.99"))).isEqualByComparingTo("74.99");
    }

    @Test
    @DisplayName("RN0014 — preço mínimo sem autorização do gerente é o maior custo + margem")
    void precoMinimoPelaMargem() {
        GrupoPrecificacao lancamentos = new GrupoPrecificacao("Lançamentos", new BigDecimal("45.00"), null);
        Jogo j = jogo(lancamentos, "200.00", "290.00", 10);

        assertThat(j.precoMinimoPelaMargem()).isEqualByComparingTo("290.00");
    }

    @Test
    @DisplayName("RF0052 — entrada com custo maior recalcula o preço de todos os itens do jogo")
    void entradaComCustoMaiorRecalculaOPreco() {
        GrupoPrecificacao catalogo = new GrupoPrecificacao("Catálogo", new BigDecimal("35.00"), null);
        Jogo j = jogo(catalogo, "100.00", "135.00", 4);

        j.registrarEntrada(6, new BigDecimal("120.00"));

        assertThat(j.getEstoque()).isEqualTo(10);
        assertThat(j.getValorCusto()).isEqualByComparingTo("120.00");
        assertThat(j.getPreco()).isEqualByComparingTo("162.00");
    }

    @Test
    @DisplayName("RF0052 — entrada com custo menor mantém o preço calculado sobre o maior custo")
    void entradaComCustoMenorMantemOPreco() {
        GrupoPrecificacao catalogo = new GrupoPrecificacao("Catálogo", new BigDecimal("35.00"), null);
        Jogo j = jogo(catalogo, "100.00", "135.00", 4);

        j.registrarEntrada(3, new BigDecimal("80.00"));

        assertThat(j.getEstoque()).isEqualTo(7);
        assertThat(j.getValorCusto()).isEqualByComparingTo("100.00");
        assertThat(j.getPreco()).isEqualByComparingTo("135.00");
    }

    @Test
    @DisplayName("RN0012 — o jogo pode ter várias categorias: a principal e as adicionais")
    void variasCategorias() {
        GrupoPrecificacao catalogo = new GrupoPrecificacao("Catálogo", new BigDecimal("35.00"), null);
        Jogo j = jogo(catalogo, "100.00", "135.00", 4);

        assertThat(j.todasAsCategorias()).containsExactly("Metroidvania", "Ação");
    }
}
