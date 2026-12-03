package com.games.vendas.adapter.out.persistence.repository;

import com.games.vendas.domain.entity.GrupoPrecificacao;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface GrupoPrecificacaoRepository extends JpaRepository<GrupoPrecificacao, Long> {

    List<GrupoPrecificacao> findAllByOrderByMargemLucroAsc();

    Optional<GrupoPrecificacao> findByNomeIgnoreCase(String nome);
}
