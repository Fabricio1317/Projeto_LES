package com.games.vendas.application.service;

import com.games.vendas.adapter.out.persistence.repository.JogoRepository;
import com.games.vendas.adapter.out.persistence.repository.PedidoItemRepository;
import com.games.vendas.domain.entity.Jogo;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** RF0013 / RN0016 — inativação automática de jogos sem estoque e com vendas abaixo do mínimo no período. */
@ExtendWith(MockitoExtension.class)
class InativacaoAutomaticaServiceTest {

    @Mock private JogoRepository jogoRepository;
    @Mock private PedidoItemRepository pedidoItemRepository;
    @Mock private JogoService jogoService;
    @Mock private ParametroService parametros;

    @InjectMocks private InativacaoAutomaticaService service;

    private static Jogo semEstoque(long id, String titulo) {
        Jogo j = new Jogo(titulo, "PC", "Ação", "Dev", "Dist", "12", 2015, "789000000" + id, new BigDecimal("50.00"), 0,
                new BigDecimal("0.150"));
        ReflectionTestUtils.setField(j, "id", id);
        j.definirCodigo(String.format("JOG-%06d", id));
        return j;
    }

    @Test
    @DisplayName("RN0016 — inativa só os jogos sem estoque com vendas abaixo do valor mínimo no período")
    void inativaSomenteAbaixoDoMinimo() {
        Jogo parado = semEstoque(1L, "Jogo parado");
        Jogo vendendo = semEstoque(2L, "Jogo vendendo");
        when(parametros.inativacaoValorMinimoVendas()).thenReturn(new BigDecimal("100.00"));
        when(parametros.inativacaoPeriodoDias()).thenReturn(90);
        when(jogoRepository.findByAtivoTrueAndEstoque(0)).thenReturn(List.of(parado, vendendo));
        when(pedidoItemRepository.somarVendasDoJogo(eq(1L), any(), any())).thenReturn(new BigDecimal("39.90"));
        when(pedidoItemRepository.somarVendasDoJogo(eq(2L), any(), any())).thenReturn(new BigDecimal("499.00"));

        InativacaoAutomaticaService.Resultado r = service.executar();

        assertThat(r.analisados()).isEqualTo(2);
        assertThat(r.inativados()).extracting(InativacaoAutomaticaService.JogoInativado::titulo).containsExactly("Jogo parado");
        verify(jogoService).inativarAutomaticamente(eq(parado), anyString());
        verify(jogoService, never()).inativarAutomaticamente(eq(vendendo), anyString());
    }
}
