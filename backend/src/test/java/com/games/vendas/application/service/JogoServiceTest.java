package com.games.vendas.application.service;

import com.games.cliente.application.exception.RegraNegocioException;
import com.games.cliente.application.service.AuditoriaService;
import com.games.vendas.adapter.in.web.dto.request.JogoRequest;
import com.games.vendas.adapter.out.persistence.repository.GrupoPrecificacaoRepository;
import com.games.vendas.adapter.out.persistence.repository.JogoRepository;
import com.games.vendas.adapter.out.persistence.repository.SituacaoJogoRepository;
import com.games.vendas.domain.entity.GrupoPrecificacao;
import com.games.vendas.domain.entity.Jogo;
import com.games.vendas.domain.entity.SituacaoJogo;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** RF0011 / RF0012 / RF0014 / RF0016 — cadastro, alteração com margem (RN0014), inativação e ativação de jogos. */
@ExtendWith(MockitoExtension.class)
class JogoServiceTest {

    @Mock private JogoRepository repository;
    @Mock private GrupoPrecificacaoRepository grupoRepository;
    @Mock private SituacaoJogoRepository situacaoRepository;
    @Mock private EstoqueService estoqueService;
    @Mock private AuditoriaService auditoria;

    @InjectMocks private JogoService service;

    private GrupoPrecificacao catalogo;
    private Jogo jogo;

    @BeforeEach
    void setUp() {
        catalogo = new GrupoPrecificacao("Catálogo", new BigDecimal("35.00"), null);
        ReflectionTestUtils.setField(catalogo, "id", 2L);
        jogo = new Jogo("Hades", "PC", "Roguelike", "Supergiant", "Supergiant", "12", 2020,
                "7890000000017", new BigDecimal("135.00"), 5, new BigDecimal("0.150"));
        jogo.definirCadastro(dados(catalogo));
        jogo.definirValorCusto(new BigDecimal("100.00"));
        jogo.definirCodigo("JOG-000001");
        ReflectionTestUtils.setField(jogo, "id", 1L);

        lenient().when(repository.findById(1L)).thenReturn(Optional.of(jogo));
        lenient().when(repository.findAll()).thenReturn(List.of(jogo));
        lenient().when(grupoRepository.findById(2L)).thenReturn(Optional.of(catalogo));
        lenient().when(repository.save(any(Jogo.class))).thenAnswer(inv -> {
            Jogo j = inv.getArgument(0);
            if (j.getId() == null) ReflectionTestUtils.setField(j, "id", 9L);
            return j;
        });
    }

    private static Jogo.DadosCadastro dados(GrupoPrecificacao grupo) {
        return new Jogo.DadosCadastro("Hades", "PC", "Roguelike", Set.of(), "Supergiant", "Supergiant", "12", 2020,
                "Standard", "PC-00001", 1, "Sinopse", new BigDecimal("19"), new BigDecimal("13.5"), new BigDecimal("1.4"),
                new BigDecimal("0.150"), "7890000000017", grupo);
    }

    private static JogoRequest requisicao(String titulo, String codigoBarras, BigDecimal custo, BigDecimal preco, String justificativa) {
        return new JogoRequest(titulo, "PC", "Roguelike", List.of("Ação"), "Supergiant", "Supergiant", "12", 2020,
                "Standard", "PC-00001", 1, "Sinopse", new BigDecimal("19"), new BigDecimal("13.5"), new BigDecimal("1.4"),
                new BigDecimal("0.150"), codigoBarras, 2L, custo, preco, justificativa);
    }

    @Test
    @DisplayName("RF0011 / RN0013 — cadastro calcula o preço pelo custo e pela margem e gera o código do jogo")
    void cadastroCalculaPrecoEGeraCodigo() {
        Jogo novo = service.cadastrar(requisicao("Celeste", "7890000000024", new BigDecimal("40.00"), null, null));

        assertThat(novo.getPreco()).isEqualByComparingTo("54.00");
        assertThat(novo.getCodigo()).isEqualTo("JOG-000009");
        assertThat(novo.getEstoque()).isZero();
        assertThat(novo.todasAsCategorias()).containsExactly("Roguelike", "Ação");
    }

    @Test
    @DisplayName("RN0013 — cadastro sem valor de custo é recusado")
    void cadastroSemCustoRecusado() {
        assertThatThrownBy(() -> service.cadastrar(requisicao("Celeste", "7890000000024", null, null, null)))
                .isInstanceOf(RegraNegocioException.class)
                .extracting("codigoRegra").isEqualTo("RN0013");
    }

    @Test
    @DisplayName("RF0011 — código de barras repetido é recusado")
    void codigoDeBarrasRepetido() {
        assertThatThrownBy(() -> service.cadastrar(requisicao("Outro jogo", "7890000000017", new BigDecimal("40.00"), null, null)))
                .isInstanceOf(RegraNegocioException.class)
                .extracting("codigoRegra").isEqualTo("RF0011");
    }

    @Test
    @DisplayName("RN0014 — administrador não altera o preço para baixo da margem")
    void precoAbaixoDaMargemSemGerente() {
        assertThatThrownBy(() -> service.alterar(1L, requisicao("Hades", "7890000000017", null, new BigDecimal("120.00"), null), false))
                .isInstanceOf(RegraNegocioException.class)
                .extracting("codigoRegra").isEqualTo("RN0014");
        verify(repository, never()).save(any());
    }

    @Test
    @DisplayName("RN0014 — gerente de vendas precisa justificar o preço abaixo da margem")
    void gerenteSemJustificativa() {
        assertThatThrownBy(() -> service.alterar(1L, requisicao("Hades", "7890000000017", null, new BigDecimal("120.00"), " "), true))
                .isInstanceOf(RegraNegocioException.class)
                .extracting("codigoRegra").isEqualTo("RN0014");
    }

    @Test
    @DisplayName("RN0014 — gerente de vendas autoriza o preço abaixo da margem com justificativa")
    void gerenteAutorizaComJustificativa() {
        Jogo alterado = service.alterar(1L, requisicao("Hades", "7890000000017", null, new BigDecimal("120.00"),
                "Promoção de aniversário da loja"), true);

        assertThat(alterado.getPreco()).isEqualByComparingTo("120.00");
        verify(auditoria).registrar(any(), any(), any(), any(),
                org.mockito.ArgumentMatchers.contains("autorizado pelo gerente de vendas"));
    }

    @Test
    @DisplayName("RN0014 — preço acima da margem é alterado pelo administrador")
    void precoAcimaDaMargem() {
        Jogo alterado = service.alterar(1L, requisicao("Hades", "7890000000017", null, new BigDecimal("149.90"), null), false);

        assertThat(alterado.getPreco()).isEqualByComparingTo("149.90");
    }

    @Test
    @DisplayName("RF0012 / RN0015 — inativação exige categoria e justificativa e fica no histórico")
    void inativacaoComCategoriaEJustificativa() {
        assertThatThrownBy(() -> service.inativar(1L, null, "Sem fornecedor"))
                .isInstanceOf(RegraNegocioException.class).extracting("codigoRegra").isEqualTo("RN0015");
        assertThatThrownBy(() -> service.inativar(1L, "DESCONTINUADO", ""))
                .isInstanceOf(RegraNegocioException.class).extracting("codigoRegra").isEqualTo("RN0015");

        Jogo inativo = service.inativar(1L, "DESCONTINUADO", "Distribuidora encerrou a produção");

        assertThat(inativo.isAtivo()).isFalse();
        ArgumentCaptor<SituacaoJogo> historico = ArgumentCaptor.forClass(SituacaoJogo.class);
        verify(situacaoRepository).save(historico.capture());
        assertThat(historico.getValue().getTipo()).isEqualTo(SituacaoJogo.Tipo.INATIVACAO);
        assertThat(historico.getValue().getJustificativa()).isEqualTo("Distribuidora encerrou a produção");
    }

    @Test
    @DisplayName("RF0016 / RN0017 — ativação exige categoria e justificativa; jogo ativo não é ativado de novo")
    void ativacaoComCategoriaEJustificativa() {
        assertThatThrownBy(() -> service.ativar(1L, "RETORNO_AO_MERCADO", "Voltou ao catálogo"))
                .isInstanceOf(RegraNegocioException.class).extracting("codigoRegra").isEqualTo("RF0016");

        jogo.inativar("FORA DE MERCADO", "Sem vendas");
        assertThatThrownBy(() -> service.ativar(1L, null, "Voltou ao catálogo"))
                .isInstanceOf(RegraNegocioException.class).extracting("codigoRegra").isEqualTo("RN0017");

        Jogo ativo = service.ativar(1L, "RETORNO_AO_MERCADO", "Voltou ao catálogo da distribuidora");
        assertThat(ativo.isAtivo()).isTrue();
    }
}
