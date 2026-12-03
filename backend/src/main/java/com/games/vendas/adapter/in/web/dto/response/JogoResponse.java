package com.games.vendas.adapter.in.web.dto.response;

import com.games.vendas.application.service.JogoService.JogoComDisponibilidade;
import com.games.vendas.domain.entity.Jogo;

import java.math.BigDecimal;
import java.util.List;

public record JogoResponse(
        Long id,
        String codigo,
        String titulo,
        String plataforma,
        String genero,
        String desenvolvedora,
        String distribuidora,
        String classificacaoIndicativa,
        Integer ano,
        String codigoBarras,
        BigDecimal preco,
        BigDecimal pesoKg,
        int estoque,
        int disponivel,
        List<String> categorias,
        String edicao,
        boolean ativo,
        String sinopse,
        String codigoProduto,
        Integer quantidadeMidias,
        BigDecimal alturaCm,
        BigDecimal larguraCm,
        BigDecimal profundidadeCm
) {
    public static JogoResponse from(JogoComDisponibilidade d) {
        Jogo j = d.jogo();
        return new JogoResponse(j.getId(), j.getCodigo(), j.getTitulo(), j.getPlataforma(), j.getGenero(), j.getDesenvolvedora(),
                j.getDistribuidora(), j.getClassificacaoIndicativa(), j.getAno(), j.getCodigoBarras(),
                j.getPreco(), j.getPesoKg(), j.getEstoque(), d.disponivel(), j.todasAsCategorias(), j.getEdicao(), j.isAtivo(),
                j.getSinopse(), j.getCodigoProduto(), j.getQuantidadeMidias(), j.getAlturaCm(), j.getLarguraCm(), j.getProfundidadeCm());
    }
}
