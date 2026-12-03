package com.games.vendas.adapter.out.persistence.repository;

import com.games.vendas.domain.entity.EntradaEstoque;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EntradaEstoqueRepository extends JpaRepository<EntradaEstoque, Long> {

    List<EntradaEstoque> findByJogoIdOrderByDataEntradaDescIdDesc(Long jogoId);

    boolean existsByJogoId(Long jogoId);
}
