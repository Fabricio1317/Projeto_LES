package com.games.vendas.adapter.out.persistence.repository;

import com.games.vendas.domain.entity.SituacaoJogo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SituacaoJogoRepository extends JpaRepository<SituacaoJogo, Long> {

    List<SituacaoJogo> findByJogoIdOrderByDataDescIdDesc(Long jogoId);
}
