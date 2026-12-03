package com.games.vendas.adapter.in.web.controller;

import com.games.vendas.adapter.in.web.dto.request.AjusteEstoqueRequest;
import com.games.vendas.adapter.in.web.dto.request.EntradaEstoqueRequest;
import com.games.vendas.adapter.in.web.dto.request.JogoRequest;
import com.games.vendas.adapter.in.web.dto.request.SituacaoJogoRequest;
import com.games.vendas.adapter.in.web.dto.response.EntradaEstoqueResponse;
import com.games.vendas.adapter.in.web.dto.response.JogoDetalheResponse;
import com.games.vendas.adapter.in.web.dto.response.JogoResponse;
import com.games.vendas.adapter.in.web.dto.response.SituacaoJogoResponse;
import com.games.vendas.adapter.in.web.interceptor.SomenteAdministrador;
import com.games.vendas.application.service.EntradaEstoqueService;
import com.games.vendas.application.service.EstoqueService;
import com.games.vendas.application.service.InativacaoAutomaticaService;
import com.games.vendas.application.service.JogoService;
import com.games.vendas.application.service.JogoService.FiltroJogos;
import com.games.vendas.application.service.JogoService.JogoComDisponibilidade;
import com.games.vendas.domain.entity.Jogo;
import com.games.vendas.domain.enums.CategoriaAtivacao;
import com.games.vendas.domain.enums.CategoriaInativacao;
import com.games.vendas.domain.enums.PerfilUsuario;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;
import java.util.List;
import java.util.Map;

/**
 * Catálogo da loja, visão administrativa do estoque e o cadastro de jogos (RF0011–RF0016, RF0051/RF0052).
 * As rotas de escrita e a consulta completa são do administrador (o gerente de vendas também acessa).
 */
@RestController
@RequestMapping("/api/jogos")
public class JogoController {

    private final JogoService service;
    private final EstoqueService estoqueService;
    private final EntradaEstoqueService entradaService;
    private final InativacaoAutomaticaService inativacaoAutomatica;

    public JogoController(JogoService service, EstoqueService estoqueService, EntradaEstoqueService entradaService,
                          InativacaoAutomaticaService inativacaoAutomatica) {
        this.service = service;
        this.estoqueService = estoqueService;
        this.entradaService = entradaService;
        this.inativacaoAutomatica = inativacaoAutomatica;
    }

    /** Catálogo com a disponibilidade para o cliente informado (RN0031 / RN0044). */
    @GetMapping
    public ResponseEntity<List<JogoResponse>> catalogo(@RequestParam(required = false) Long clienteId) {
        return ResponseEntity.ok(service.listarCatalogo(clienteId).stream().map(JogoResponse::from).toList());
    }

    /** Estoque físico e disponível de todos os jogos (administrador). */
    @GetMapping("/estoque")
    public ResponseEntity<List<JogoResponse>> estoque() {
        return ResponseEntity.ok(service.listarEstoque().stream().map(JogoResponse::from).toList());
    }

    /** RF0015 — consulta por qualquer campo de identificação, isolado ou combinado. */
    @SomenteAdministrador
    @GetMapping("/consulta")
    public ResponseEntity<List<JogoDetalheResponse>> consultar(
            @RequestParam(required = false) String codigo, @RequestParam(required = false) String titulo,
            @RequestParam(required = false) String plataforma, @RequestParam(required = false) String categoria,
            @RequestParam(required = false) String desenvolvedora, @RequestParam(required = false) String distribuidora,
            @RequestParam(required = false) Integer ano, @RequestParam(required = false) String edicao,
            @RequestParam(required = false) String codigoProduto, @RequestParam(required = false) String codigoBarras,
            @RequestParam(required = false) String classificacaoIndicativa,
            @RequestParam(required = false) Long grupoPrecificacaoId, @RequestParam(required = false) String situacao) {
        FiltroJogos filtro = new FiltroJogos(codigo, titulo, plataforma, categoria, desenvolvedora, distribuidora, ano,
                edicao, codigoProduto, codigoBarras, classificacaoIndicativa, grupoPrecificacaoId, situacao);
        return ResponseEntity.ok(service.consultar(filtro).stream().map(JogoDetalheResponse::from).toList());
    }

    @SomenteAdministrador
    @GetMapping("/{id}")
    public ResponseEntity<JogoDetalheResponse> detalhar(@PathVariable Long id) {
        return ResponseEntity.ok(JogoDetalheResponse.from(service.buscar(id)));
    }

    /** RF0011 — cadastro completo (RN0011); o preço sai do custo e do grupo de precificação (RN0013). */
    @SomenteAdministrador
    @PostMapping
    public ResponseEntity<JogoDetalheResponse> cadastrar(@Valid @RequestBody JogoRequest req) {
        return ResponseEntity.status(201).body(JogoDetalheResponse.from(service.cadastrar(req)));
    }

    /** RF0014 — alteração; preço abaixo da margem só com o perfil de gerente de vendas (RN0014). */
    @SomenteAdministrador
    @PutMapping("/{id}")
    public ResponseEntity<JogoDetalheResponse> alterar(@PathVariable Long id, @Valid @RequestBody JogoRequest req,
                                                       @RequestHeader(value = PerfilUsuario.CABECALHO, required = false) String perfil) {
        boolean gerente = PerfilUsuario.GERENTE_VENDAS.name().equalsIgnoreCase(perfil);
        return ResponseEntity.ok(JogoDetalheResponse.from(service.alterar(id, req, gerente)));
    }

    /** RF0012 / RN0015 — inativação com categoria e justificativa. */
    @SomenteAdministrador
    @PatchMapping("/{id}/inativar")
    public ResponseEntity<JogoDetalheResponse> inativar(@PathVariable Long id, @RequestBody SituacaoJogoRequest req) {
        return ResponseEntity.ok(JogoDetalheResponse.from(service.inativar(id, req.categoria(), req.justificativa())));
    }

    /** RF0016 / RN0017 — ativação com categoria e justificativa. */
    @SomenteAdministrador
    @PatchMapping("/{id}/ativar")
    public ResponseEntity<JogoDetalheResponse> ativar(@PathVariable Long id, @RequestBody SituacaoJogoRequest req) {
        return ResponseEntity.ok(JogoDetalheResponse.from(service.ativar(id, req.categoria(), req.justificativa())));
    }

    @SomenteAdministrador
    @GetMapping("/{id}/situacoes")
    public ResponseEntity<List<SituacaoJogoResponse>> situacoes(@PathVariable Long id) {
        return ResponseEntity.ok(service.historicoSituacao(id).stream().map(SituacaoJogoResponse::from).toList());
    }

    /** Categorias de inativação (RN0015 / RN0016) e de ativação (RN0017), para os formulários. */
    @GetMapping("/categorias-situacao")
    public ResponseEntity<Map<String, List<Map<String, String>>>> categoriasSituacao() {
        return ResponseEntity.ok(Map.of(
                "inativacao", Arrays.stream(CategoriaInativacao.values()).map(c -> Map.of("valor", c.name(), "descricao", c.getDescricao())).toList(),
                "ativacao", Arrays.stream(CategoriaAtivacao.values()).map(c -> Map.of("valor", c.name(), "descricao", c.getDescricao())).toList()));
    }

    /** RF0013 / RN0016 — executa agora a inativação automática (ela também roda todo dia às 3h). */
    @SomenteAdministrador
    @PostMapping("/inativacao-automatica")
    public ResponseEntity<InativacaoAutomaticaService.Resultado> inativacaoAutomatica() {
        return ResponseEntity.ok(inativacaoAutomatica.executar());
    }

    /** RF0051 — entrada de itens no estoque (RN0050, RN0051, RN0061, RN0062, RNF0064 e RF0052). */
    @SomenteAdministrador
    @PostMapping("/{id}/entradas")
    public ResponseEntity<EntradaEstoqueResponse> registrarEntrada(@PathVariable Long id, @RequestBody EntradaEstoqueRequest req) {
        return ResponseEntity.status(201).body(EntradaEstoqueResponse.from(entradaService.registrar(id, req)));
    }

    @SomenteAdministrador
    @GetMapping("/{id}/entradas")
    public ResponseEntity<List<EntradaEstoqueResponse>> entradas(@PathVariable Long id) {
        return ResponseEntity.ok(entradaService.listar(id).stream().map(EntradaEstoqueResponse::from).toList());
    }

    @SomenteAdministrador
    @PatchMapping("/{id}/estoque")
    public ResponseEntity<JogoResponse> ajustarEstoque(@PathVariable Long id, @Valid @RequestBody AjusteEstoqueRequest req) {
        Jogo jogo = service.ajustarEstoque(id, req.estoque());
        return ResponseEntity.ok(JogoResponse.from(new JogoComDisponibilidade(jogo, estoqueService.disponivelGeral(jogo))));
    }
}
