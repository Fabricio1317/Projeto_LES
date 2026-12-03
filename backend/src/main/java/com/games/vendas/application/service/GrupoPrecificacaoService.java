package com.games.vendas.application.service;

import com.games.cliente.application.exception.RecursoNaoEncontradoException;
import com.games.cliente.application.service.AuditoriaService;
import com.games.vendas.adapter.out.persistence.repository.GrupoPrecificacaoRepository;
import com.games.vendas.domain.entity.GrupoPrecificacao;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

/** RN0013 — grupos de precificação com a margem de lucro parametrizada. */
@Service
public class GrupoPrecificacaoService {

    private final GrupoPrecificacaoRepository repository;
    private final AuditoriaService auditoria;

    public GrupoPrecificacaoService(GrupoPrecificacaoRepository repository, AuditoriaService auditoria) {
        this.repository = repository;
        this.auditoria = auditoria;
    }

    @Transactional(readOnly = true)
    public List<GrupoPrecificacao> listar() {
        return repository.findAllByOrderByMargemLucroAsc();
    }

    /** A nova margem vale para as próximas entradas, alterações de preço e cadastros; os preços atuais ficam. */
    @Transactional
    public GrupoPrecificacao alterarMargem(Long id, BigDecimal margem) {
        GrupoPrecificacao grupo = repository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Grupo de precificação não encontrado: id=" + id));
        BigDecimal anterior = grupo.getMargemLucro();
        grupo.alterarMargem(margem);
        grupo = repository.save(grupo);
        auditoria.registrar("GrupoPrecificacao", grupo.getId(), "UPDATE", "admin",
                "Margem do grupo " + grupo.getNome() + " alterada de " + anterior + "% para " + margem + "%");
        return grupo;
    }
}
