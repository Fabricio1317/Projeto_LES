package com.games.vendas.adapter.in.web.controller;

import com.games.vendas.adapter.in.web.dto.request.MargemRequest;
import com.games.vendas.adapter.in.web.dto.response.GrupoPrecificacaoResponse;
import com.games.vendas.adapter.in.web.interceptor.SomenteAdministrador;
import com.games.vendas.application.service.GrupoPrecificacaoService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** RN0013 — grupos de precificação e a margem de lucro de cada um. */
@RestController
@RequestMapping("/api/grupos-precificacao")
public class GrupoPrecificacaoController {

    private final GrupoPrecificacaoService service;

    public GrupoPrecificacaoController(GrupoPrecificacaoService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<GrupoPrecificacaoResponse>> listar() {
        return ResponseEntity.ok(service.listar().stream().map(GrupoPrecificacaoResponse::from).toList());
    }

    @SomenteAdministrador
    @PutMapping("/{id}")
    public ResponseEntity<GrupoPrecificacaoResponse> alterarMargem(@PathVariable Long id, @Valid @RequestBody MargemRequest req) {
        return ResponseEntity.ok(GrupoPrecificacaoResponse.from(service.alterarMargem(id, req.margemLucro())));
    }
}
