package com.games.vendas.adapter.in.web.dto.response;

import com.games.vendas.domain.entity.GrupoPrecificacao;
import com.games.vendas.domain.entity.Jogo;

import java.math.BigDecimal;
import java.util.List;

/** Cadastro completo do jogo (RF0011–RF0016), usado na aba Jogos do administrador. */
public record JogoDetalheResponse(
        Long id,
        String codigo,
        String titulo,
        String plataforma,
        String genero,
        List<String> categoriasAdicionais,
        List<String> categorias,
        String desenvolvedora,
        String distribuidora,
        String classificacaoIndicativa,
        Integer ano,
        String edicao,
        String codigoProduto,
        Integer quantidadeMidias,
        String sinopse,
        BigDecimal alturaCm,
        BigDecimal larguraCm,
        BigDecimal profundidadeCm,
        BigDecimal pesoKg,
        String codigoBarras,
        Long grupoPrecificacaoId,
        String grupoPrecificacao,
        BigDecimal margemLucro,
        BigDecimal valorCusto,
        BigDecimal precoMinimo,
        BigDecimal preco,
        int estoque,
        boolean ativo,
        String categoriaInativacao,
        String justificativaInativacao
) {
    public static JogoDetalheResponse from(Jogo j) {
        GrupoPrecificacao g = j.getGrupoPrecificacao();
        return new JogoDetalheResponse(j.getId(), j.getCodigo(), j.getTitulo(), j.getPlataforma(), j.getGenero(),
                List.copyOf(j.getCategoriasAdicionais()), j.todasAsCategorias(), j.getDesenvolvedora(), j.getDistribuidora(),
                j.getClassificacaoIndicativa(), j.getAno(), j.getEdicao(), j.getCodigoProduto(), j.getQuantidadeMidias(),
                j.getSinopse(), j.getAlturaCm(), j.getLarguraCm(), j.getProfundidadeCm(), j.getPesoKg(), j.getCodigoBarras(),
                g == null ? null : g.getId(), g == null ? null : g.getNome(), g == null ? null : g.getMargemLucro(),
                j.getValorCusto(), j.precoMinimoPelaMargem(), j.getPreco(), j.getEstoque(), j.isAtivo(),
                j.getCategoriaInativacao(), j.getJustificativaInativacao());
    }
}
