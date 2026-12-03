package com.games.vendas.application.service;

import com.games.cliente.application.exception.RegraNegocioException;
import com.games.cliente.application.service.AuditoriaService;
import com.games.vendas.adapter.in.web.dto.request.EntradaEstoqueRequest;
import com.games.vendas.adapter.out.persistence.repository.EntradaEstoqueRepository;
import com.games.vendas.adapter.out.persistence.repository.JogoRepository;
import com.games.vendas.domain.entity.EntradaEstoque;
import com.games.vendas.domain.entity.Jogo;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * RF0051 — entrada de itens de um jogo já cadastrado no estoque, com as validações do DRS:
 * RN0050 (produto, quantidade, custo, fornecedor e data obrigatórios), RN0061 (quantidade maior que zero),
 * RN0062 (todo item tem valor de custo) e RNF0064 (sem data de entrada não há registro). O preço de venda é
 * recalculado pelo grupo de precificação sobre o maior custo (RF0052 / RN0051).
 */
@Service
public class EntradaEstoqueService {

    private final EntradaEstoqueRepository repository;
    private final JogoRepository jogoRepository;
    private final JogoService jogoService;
    private final AuditoriaService auditoria;

    public EntradaEstoqueService(EntradaEstoqueRepository repository, JogoRepository jogoRepository,
                                 JogoService jogoService, AuditoriaService auditoria) {
        this.repository = repository;
        this.jogoRepository = jogoRepository;
        this.jogoService = jogoService;
        this.auditoria = auditoria;
    }

    @Transactional
    public EntradaEstoque registrar(Long jogoId, EntradaEstoqueRequest req) {
        Jogo jogo = jogoService.buscar(jogoId);
        validar(req);
        BigDecimal precoAnterior = jogo.getPreco();
        jogo.registrarEntrada(req.quantidade(), req.valorCusto());
        jogo = jogoRepository.save(jogo);
        EntradaEstoque entrada = repository.save(new EntradaEstoque(jogo, req.quantidade(), req.valorCusto(),
                req.fornecedor().trim(), req.dataEntrada(), jogo.getPreco()));
        String preco = precoAnterior.compareTo(jogo.getPreco()) == 0
                ? "preço mantido em R$ " + JogoService.moeda(jogo.getPreco())
                : "preço de R$ " + JogoService.moeda(precoAnterior) + " para R$ " + JogoService.moeda(jogo.getPreco());
        auditoria.registrar("EntradaEstoque", entrada.getId(), "INSERT", "admin",
                "Entrada de " + req.quantidade() + " item(ns) de " + jogo.getCodigo() + " " + jogo.getTitulo()
                        + " (" + jogo.getPlataforma() + "), custo R$ " + JogoService.moeda(req.valorCusto()) + ", fornecedor "
                        + req.fornecedor().trim() + ", data " + req.dataEntrada() + "; estoque " + jogo.getEstoque() + "; " + preco);
        return entrada;
    }

    @Transactional(readOnly = true)
    public List<EntradaEstoque> listar(Long jogoId) {
        jogoService.buscar(jogoId);
        return repository.findByJogoIdOrderByDataEntradaDescIdDesc(jogoId);
    }

    /** As regras de entrada, na ordem em que o DRS as apresenta. */
    static void validar(EntradaEstoqueRequest req) {
        if (req.quantidade() == null) {
            throw new RegraNegocioException("RN0050", "Informe a quantidade de itens da entrada.");
        }
        if (req.quantidade() <= 0) {
            throw new RegraNegocioException("RN0061", "A quantidade da entrada deve ser maior que zero.");
        }
        if (req.valorCusto() == null || req.valorCusto().compareTo(BigDecimal.ZERO) <= 0) {
            throw new RegraNegocioException("RN0062", "Informe o valor de custo dos itens (maior que zero).");
        }
        if (req.fornecedor() == null || req.fornecedor().isBlank()) {
            throw new RegraNegocioException("RN0050", "Informe o fornecedor dos itens.");
        }
        if (req.dataEntrada() == null) {
            throw new RegraNegocioException("RNF0064", "Informe a data de entrada dos itens.");
        }
        if (req.dataEntrada().isAfter(LocalDate.now())) {
            throw new RegraNegocioException("RN0050", "A data de entrada não pode ser futura.");
        }
    }
}
