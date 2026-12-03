package com.games.vendas.application.service;

import com.games.cliente.application.exception.RegraNegocioException;
import com.games.vendas.adapter.out.persistence.repository.JogoRepository;
import com.games.vendas.adapter.out.persistence.repository.PedidoItemRepository;
import com.games.vendas.domain.enums.StatusPedido;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

/**
 * RF0055 — histórico de vendas por período, comparando categorias de produto (gêneros dos jogos):
 * valor total vendido em reais (preço × quantidade dos itens; o frete não pertence a uma categoria)
 * agrupado por mês/ano da data da compra. Os status considerados seguem o critério escolhido: o padrão é o
 * da atividade de análise (somente ENTREGUE); o critério RN0074 do DRS soma APROVADA, EM TRANSPORTE e
 * ENTREGUE. Nos dois, compras REPROVADA ou canceladas nunca entram. RF0058 exporta os dados em planilha.
 */
@Service
public class AnaliseVendasService {

    /** Cada categoria é uma linha do gráfico; o limite acompanha as cores distinguíveis da paleta. */
    public static final int MAXIMO_CATEGORIAS = 8;

    /** RN0072 — o período da consulta tem no mínimo 1 mês e no máximo 24 meses. */
    public static final int PERIODO_MINIMO_MESES = 1;
    public static final int PERIODO_MAXIMO_MESES = 24;

    /** Status das compras que entram no gráfico. */
    public enum CriterioStatus {
        /** Critério da atividade de análise de vendas (padrão). */
        SOMENTE_ENTREGUE(List.of(StatusPedido.ENTREGUE)),
        /** RN0074 do DRS: APROVADA, EM TRANSPORTE ou ENTREGUE. */
        RN0074(List.of(StatusPedido.APROVADA, StatusPedido.EM_TRANSPORTE, StatusPedido.ENTREGUE));

        private final List<StatusPedido> status;

        CriterioStatus(List<StatusPedido> status) { this.status = status; }

        public List<StatusPedido> getStatus() { return status; }

        public static CriterioStatus de(String valor) {
            if (valor == null || valor.isBlank()) return SOMENTE_ENTREGUE;
            for (CriterioStatus c : values()) {
                if (c.name().equalsIgnoreCase(valor.trim())) return c;
            }
            throw new RegraNegocioException("RN0074", "Critério de status inválido: " + valor);
        }
    }

    public record SerieCategoria(String categoria, List<BigDecimal> valores, BigDecimal total) {}

    public record HistoricoVendas(LocalDate inicio, LocalDate fim, List<YearMonth> meses, List<SerieCategoria> series,
                                  CriterioStatus criterio) {}

    private final PedidoItemRepository pedidoItemRepository;
    private final JogoRepository jogoRepository;

    public AnaliseVendasService(PedidoItemRepository pedidoItemRepository, JogoRepository jogoRepository) {
        this.pedidoItemRepository = pedidoItemRepository;
        this.jogoRepository = jogoRepository;
    }

    @Transactional(readOnly = true)
    public List<String> listarCategorias() {
        return jogoRepository.listarCategorias();
    }

    @Transactional(readOnly = true)
    public HistoricoVendas historicoPorCategoria(LocalDate inicio, LocalDate fim, List<String> categoriasInformadas) {
        return historicoPorCategoria(inicio, fim, categoriasInformadas, CriterioStatus.SOMENTE_ENTREGUE);
    }

    @Transactional(readOnly = true)
    public HistoricoVendas historicoPorCategoria(LocalDate inicio, LocalDate fim, List<String> categoriasInformadas,
                                                 CriterioStatus criterio) {
        if (inicio == null || fim == null) {
            throw new RegraNegocioException("RF0055", "Informe a data de início e a data de fim do período.");
        }
        if (inicio.isAfter(fim)) {
            throw new RegraNegocioException("RF0055", "A data de início deve ser anterior ou igual à data de fim.");
        }
        // RN0072 — a data de fim entra no período: 01/04 a 30/04 é um mês; 01/01/2025 a 31/12/2026, 24 meses
        LocalDate diaSeguinteAoFim = fim.plusDays(1);
        if (diaSeguinteAoFim.isBefore(inicio.plusMonths(PERIODO_MINIMO_MESES))) {
            throw new RegraNegocioException("RN0072", "O período da consulta deve ter no mínimo " + PERIODO_MINIMO_MESES + " mês.");
        }
        if (diaSeguinteAoFim.isAfter(inicio.plusMonths(PERIODO_MAXIMO_MESES))) {
            throw new RegraNegocioException("RN0072", "O período da consulta deve ter no máximo " + PERIODO_MAXIMO_MESES + " meses.");
        }
        List<String> categorias = new ArrayList<>(new LinkedHashSet<>(
                categoriasInformadas == null ? List.of() : categoriasInformadas.stream().filter(c -> !c.isBlank()).toList()));
        if (categorias.isEmpty()) {
            throw new RegraNegocioException("RF0055", "Selecione ao menos uma categoria para a consulta.");
        }
        if (categorias.size() > MAXIMO_CATEGORIAS) {
            throw new RegraNegocioException("RF0055", "Selecione no máximo " + MAXIMO_CATEGORIAS + " categorias para comparar.");
        }

        List<YearMonth> meses = new ArrayList<>();
        for (YearMonth m = YearMonth.from(inicio); !m.isAfter(YearMonth.from(fim)); m = m.plusMonths(1)) {
            meses.add(m);
        }

        Map<String, Map<YearMonth, BigDecimal>> vendas = new HashMap<>();
        for (Object[] linha : pedidoItemRepository.somarVendasPorCategoriaEMes(criterio.getStatus(),
                inicio.atStartOfDay(), fim.plusDays(1).atStartOfDay(), categorias)) {
            YearMonth mes = YearMonth.of(((Number) linha[1]).intValue(), ((Number) linha[2]).intValue());
            vendas.computeIfAbsent((String) linha[0], c -> new HashMap<>()).put(mes, new BigDecimal(linha[3].toString()));
        }

        List<SerieCategoria> series = categorias.stream().map(categoria -> {
            Map<YearMonth, BigDecimal> porMes = vendas.getOrDefault(categoria, Map.of());
            List<BigDecimal> valores = meses.stream().map(m -> porMes.getOrDefault(m, BigDecimal.ZERO)).toList();
            return new SerieCategoria(categoria, valores, valores.stream().reduce(BigDecimal.ZERO, BigDecimal::add));
        }).toList();
        return new HistoricoVendas(inicio, fim, meses, series, criterio);
    }

    /**
     * RF0058 — os dados do gráfico (período, categoria, mês e valor de venda) em planilha CSV, separada por
     * ponto e vírgula e com vírgula decimal, como o Excel em português abre direto.
     */
    @Transactional(readOnly = true)
    public String exportarCsv(LocalDate inicio, LocalDate fim, List<String> categorias, CriterioStatus criterio) {
        HistoricoVendas h = historicoPorCategoria(inicio, fim, categorias, criterio);
        java.time.format.DateTimeFormatter data = java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy");
        java.time.format.DateTimeFormatter mes = java.time.format.DateTimeFormatter.ofPattern("MM/yyyy");
        String periodo = h.inicio().format(data) + " a " + h.fim().format(data);
        String status = String.join(", ", h.criterio().getStatus().stream().map(StatusPedido::getDescricao).toList());
        StringBuilder csv = new StringBuilder("\uFEFF");
        csv.append("Período;Categoria;Mês;Valor de venda (R$);Status considerados\r\n");
        for (SerieCategoria serie : h.series()) {
            for (int i = 0; i < h.meses().size(); i++) {
                csv.append(periodo).append(';').append(serie.categoria()).append(';').append(h.meses().get(i).format(mes))
                        .append(';').append(serie.valores().get(i).setScale(2, java.math.RoundingMode.HALF_UP).toPlainString().replace('.', ','))
                        .append(';').append(status).append("\r\n");
            }
            csv.append(periodo).append(';').append(serie.categoria()).append(";Total;")
                    .append(serie.total().setScale(2, java.math.RoundingMode.HALF_UP).toPlainString().replace('.', ','))
                    .append(';').append(status).append("\r\n");
        }
        return csv.toString();
    }
}
