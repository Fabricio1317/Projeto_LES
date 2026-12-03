package com.games.vendas.application.service;

import com.games.cliente.application.exception.RegraNegocioException;
import com.games.cliente.application.service.AuditoriaService;
import com.games.vendas.adapter.in.web.dto.request.EntradaEstoqueRequest;
import com.games.vendas.adapter.out.persistence.repository.EntradaEstoqueRepository;
import com.games.vendas.adapter.out.persistence.repository.JogoRepository;
import com.games.vendas.domain.entity.EntradaEstoque;
import com.games.vendas.domain.entity.GrupoPrecificacao;
import com.games.vendas.domain.entity.Jogo;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

/** RF0051 / RF0052 — entrada em estoque com as validações RN0050, RN0061, RN0062 e RNF0064. */
@ExtendWith(MockitoExtension.class)
class EntradaEstoqueServiceTest {

    @Mock private EntradaEstoqueRepository repository;
    @Mock private JogoRepository jogoRepository;
    @Mock private JogoService jogoService;
    @Mock private AuditoriaService auditoria;

    @InjectMocks private EntradaEstoqueService service;

    private Jogo jogo;

    @BeforeEach
    void setUp() {
        GrupoPrecificacao lancamentos = new GrupoPrecificacao("Lançamentos", new BigDecimal("45.00"), null);
        jogo = new Jogo("Astro Bot", "PlayStation 5", "Plataforma", "Team Asobi", "Sony", "L", 2024,
                "7890000000031", new BigDecimal("290.00"), 2, new BigDecimal("0.200"));
        jogo.definirCadastro(new Jogo.DadosCadastro("Astro Bot", "PlayStation 5", "Plataforma", Set.of(), "Team Asobi",
                "Sony", "L", 2024, "Standard", "PPSA-00001", 1, "Sinopse", new BigDecimal("17"), new BigDecimal("13.5"),
                new BigDecimal("1.4"), new BigDecimal("0.200"), "7890000000031", lancamentos));
        jogo.definirValorCusto(new BigDecimal("200.00"));
        jogo.definirCodigo("JOG-000007");
        ReflectionTestUtils.setField(jogo, "id", 7L);
        lenient().when(jogoService.buscar(7L)).thenReturn(jogo);
        lenient().when(jogoRepository.save(any(Jogo.class))).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(repository.save(any(EntradaEstoque.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    static Stream<Arguments> entradasInvalidas() {
        LocalDate hoje = LocalDate.now();
        return Stream.of(
                Arguments.of("RN0050", new EntradaEstoqueRequest(null, new BigDecimal("10"), "Sony", hoje)),
                Arguments.of("RN0061", new EntradaEstoqueRequest(0, new BigDecimal("10"), "Sony", hoje)),
                Arguments.of("RN0061", new EntradaEstoqueRequest(-3, new BigDecimal("10"), "Sony", hoje)),
                Arguments.of("RN0062", new EntradaEstoqueRequest(5, null, "Sony", hoje)),
                Arguments.of("RN0062", new EntradaEstoqueRequest(5, BigDecimal.ZERO, "Sony", hoje)),
                Arguments.of("RN0050", new EntradaEstoqueRequest(5, new BigDecimal("10"), " ", hoje)),
                Arguments.of("RNF0064", new EntradaEstoqueRequest(5, new BigDecimal("10"), "Sony", null)),
                Arguments.of("RN0050", new EntradaEstoqueRequest(5, new BigDecimal("10"), "Sony", hoje.plusDays(1))));
    }

    @ParameterizedTest(name = "{0} — entrada inválida recusada: {1}")
    @MethodSource("entradasInvalidas")
    @DisplayName("RN0050 / RN0061 / RN0062 / RNF0064 — entradas inválidas são recusadas sem mexer no estoque")
    void entradaInvalida(String regra, EntradaEstoqueRequest req) {
        assertThatThrownBy(() -> service.registrar(7L, req))
                .isInstanceOf(RegraNegocioException.class)
                .extracting("codigoRegra").isEqualTo(regra);
        assertThat(jogo.getEstoque()).isEqualTo(2);
        verify(repository, never()).save(any());
    }

    @Test
    @DisplayName("RF0051 / RF0052 — entrada válida soma ao estoque e recalcula o preço pelo maior custo")
    void entradaValida() {
        EntradaEstoque entrada = service.registrar(7L,
                new EntradaEstoqueRequest(10, new BigDecimal("220.00"), "Sony Interactive", LocalDate.now()));

        assertThat(jogo.getEstoque()).isEqualTo(12);
        assertThat(jogo.getPreco()).isEqualByComparingTo("319.00");
        assertThat(entrada.getPrecoVendaResultante()).isEqualByComparingTo("319.00");
        verify(auditoria).registrar(any(), any(), any(), any(), any());
    }
}
