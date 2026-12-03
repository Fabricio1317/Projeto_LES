package com.games.vendas.application.service;

import com.games.vendas.adapter.out.persistence.repository.JogoRepository;
import com.games.vendas.adapter.out.persistence.repository.PedidoItemRepository;
import com.games.vendas.domain.entity.Jogo;
import com.games.vendas.domain.enums.StatusPedido;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * RF0013 / RN0016 — inativa os jogos sem estoque cujas vendas efetivadas (APROVADA, EM TRANSPORTE ou ENTREGUE)
 * nos últimos N dias somam menos que o valor mínimo; os dois valores são parâmetros do sistema. A inativação
 * é categorizada como FORA DE MERCADO. Roda todo dia de madrugada e também sob demanda, pela aba Jogos.
 */
@Service
public class InativacaoAutomaticaService {

    private static final Logger log = LoggerFactory.getLogger(InativacaoAutomaticaService.class);
    private static final List<StatusPedido> EFETIVADAS = List.of(StatusPedido.APROVADA, StatusPedido.EM_TRANSPORTE, StatusPedido.ENTREGUE);

    public record JogoInativado(Long id, String codigo, String titulo, String plataforma, BigDecimal vendas) {}

    public record Resultado(BigDecimal valorMinimo, int periodoDias, int analisados, List<JogoInativado> inativados) {}

    private final JogoRepository jogoRepository;
    private final PedidoItemRepository pedidoItemRepository;
    private final JogoService jogoService;
    private final ParametroService parametros;

    public InativacaoAutomaticaService(JogoRepository jogoRepository, PedidoItemRepository pedidoItemRepository,
                                       JogoService jogoService, ParametroService parametros) {
        this.jogoRepository = jogoRepository;
        this.pedidoItemRepository = pedidoItemRepository;
        this.jogoService = jogoService;
        this.parametros = parametros;
    }

    @Scheduled(cron = "${nexus.jogos.inativacao-automatica.cron:0 0 3 * * *}")
    public void executarAgendado() {
        Resultado r = executar();
        log.info("Inativação automática: {} jogo(s) inativado(s) de {} sem estoque", r.inativados().size(), r.analisados());
    }

    @Transactional
    public Resultado executar() {
        BigDecimal minimo = parametros.inativacaoValorMinimoVendas();
        int dias = parametros.inativacaoPeriodoDias();
        LocalDateTime desde = LocalDateTime.now().minusDays(dias);
        List<Jogo> semEstoque = jogoRepository.findByAtivoTrueAndEstoque(0);
        List<JogoInativado> inativados = new ArrayList<>();
        for (Jogo jogo : semEstoque) {
            BigDecimal vendas = pedidoItemRepository.somarVendasDoJogo(jogo.getId(), EFETIVADAS, desde);
            if (vendas.compareTo(minimo) < 0) {
                jogoService.inativarAutomaticamente(jogo, "Sem estoque e com R$ " + JogoService.moeda(vendas)
                        + " em vendas nos últimos " + dias + " dias (mínimo de R$ " + JogoService.moeda(minimo) + ").");
                inativados.add(new JogoInativado(jogo.getId(), jogo.getCodigo(), jogo.getTitulo(), jogo.getPlataforma(), vendas));
            }
        }
        return new Resultado(minimo, dias, semEstoque.size(), inativados);
    }
}
