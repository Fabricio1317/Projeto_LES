package com.games.vendas.application.service;

import com.games.cliente.application.exception.RecursoNaoEncontradoException;
import com.games.cliente.application.exception.RegraNegocioException;
import com.games.cliente.application.service.AuditoriaService;
import com.games.vendas.adapter.out.persistence.repository.ParametroSistemaRepository;
import com.games.vendas.domain.entity.ParametroSistema;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** Parâmetros do sistema — em especial o prazo de bloqueio do carrinho (RN0044). */
@Service
public class ParametroService {

    public static final long PRAZO_PADRAO_SEGUNDOS = 1800;
    public static final String INATIVACAO_VALOR_MINIMO_PADRAO = "100.00";
    public static final String INATIVACAO_PERIODO_DIAS_PADRAO = "90";

    private final ParametroSistemaRepository repository;
    private final AuditoriaService auditoria;

    public ParametroService(ParametroSistemaRepository repository, AuditoriaService auditoria) {
        this.repository = repository;
        this.auditoria = auditoria;
    }

    @Transactional(readOnly = true)
    public long prazoBloqueioCarrinhoSegundos() {
        return repository.findById(ParametroSistema.PRAZO_BLOQUEIO_CARRINHO_SEGUNDOS)
                .map(p -> Long.parseLong(p.getValor()))
                .orElse(PRAZO_PADRAO_SEGUNDOS);
    }

    /** RF0013 — valor mínimo de vendas (R$) no período para um jogo sem estoque não ser inativado. */
    @Transactional(readOnly = true)
    public java.math.BigDecimal inativacaoValorMinimoVendas() {
        return new java.math.BigDecimal(repository.findById(ParametroSistema.INATIVACAO_VALOR_MINIMO_VENDAS)
                .map(ParametroSistema::getValor).orElse(INATIVACAO_VALOR_MINIMO_PADRAO));
    }

    /** RF0013 — período, em dias, das vendas consideradas na inativação automática. */
    @Transactional(readOnly = true)
    public int inativacaoPeriodoDias() {
        return Integer.parseInt(repository.findById(ParametroSistema.INATIVACAO_PERIODO_DIAS)
                .map(ParametroSistema::getValor).orElse(INATIVACAO_PERIODO_DIAS_PADRAO));
    }

    @Transactional(readOnly = true)
    public List<ParametroSistema> listar() {
        return repository.findAll();
    }

    @Transactional
    public ParametroSistema alterar(String chave, String valor) {
        ParametroSistema parametro = repository.findById(chave)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Parâmetro não encontrado: " + chave));
        boolean prazoInvalido = !valor.matches("\\d{1,9}") || Long.parseLong(valor) <= 0;
        if (ParametroSistema.PRAZO_BLOQUEIO_CARRINHO_SEGUNDOS.equals(chave) && prazoInvalido) {
            throw new RegraNegocioException("RN0044", "O prazo de bloqueio do carrinho deve ser um número inteiro de segundos maior que zero.");
        }
        if (ParametroSistema.INATIVACAO_VALOR_MINIMO_VENDAS.equals(chave)
                && (!valor.matches("\\d{1,7}(\\.\\d{1,2})?") || new java.math.BigDecimal(valor).signum() <= 0)) {
            throw new RegraNegocioException("RF0013", "O valor mínimo de vendas deve ser um valor em reais maior que zero (ex.: 100.00).");
        }
        if (ParametroSistema.INATIVACAO_PERIODO_DIAS.equals(chave)
                && (!valor.matches("\\d{1,4}") || Integer.parseInt(valor) <= 0)) {
            throw new RegraNegocioException("RF0013", "O período da inativação automática deve ser um número de dias maior que zero.");
        }
        parametro.alterarValor(valor);
        parametro = repository.save(parametro);
        auditoria.registrar("ParametroSistema", 0L, "UPDATE", "admin", chave + " alterado para " + valor);
        return parametro;
    }
}
