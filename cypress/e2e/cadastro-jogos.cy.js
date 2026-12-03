// Testes funcionais automatizados (Cypress) da gestão de jogos e do estoque, pela aba "Jogos" do
// administrador / gerente de vendas, e dos itens restantes da análise de vendas:
// RF0011 (cadastro completo — RN0011, RN0012, RN0013), RF0014 (alteração — RN0014), RF0015 (consulta),
// RF0012 / RF0016 (inativação e ativação manuais — RN0015, RN0017), RF0013 (inativação automática — RN0016),
// RF0051 / RF0052 (entrada em estoque — RN0050, RN0051, RN0061, RN0062, RNF0064),
// RF0058 (exportação da análise em planilha), RNF0044 (formato R$ no eixo do gráfico) e RN0074 (status considerados),
// além de RNF0011 (tempo de resposta) e RNF0012 (log de auditoria).
// A aplicação deve estar rodando em http://localhost:8080 (ver README).

const {
  API, unico, criarCliente, criarCartao, criarJogo, dadosDoJogo, eanUnico, comprarViaApi, aguardarStatusPedido,
} = require("../support/vendas-helpers");

const ADMIN = { "X-Perfil": "ADMINISTRADOR" };
const CLIENTE = { "X-Perfil": "CLIENTE" };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const HOJE = iso(new Date());
const AMANHA = iso(new Date(Date.now() + 24 * 3600 * 1000));
const moeda = (v) => "R$ " + Number(v).toFixed(2).replace(".", ",");

function grupoPorNome(nome) {
  return cy.request(`${API}/grupos-precificacao`).its("body").then((grupos) => grupos.find((g) => g.nome === nome));
}

/** Jogo cadastrado pela API (pré-condição): preço pelo custo e grupo, estoque 0. */
function cadastrarJogoViaApi({ custo = 100, grupo = "Catálogo", genero = "Ação", categoriasAdicionais = [], titulo } = {}) {
  return grupoPorNome(grupo).then((g) => cy.request({ method: "POST", url: `${API}/jogos`, headers: ADMIN,
    body: { ...dadosDoJogo({ genero, categoriasAdicionais, grupoPrecificacaoId: g.id, ...(titulo ? { titulo } : {}) }), valorCusto: custo } })
    .its("body"));
}

function abrirJogos(perfil = "ADMINISTRADOR") {
  cy.visit("/index.html");
  cy.get("[data-cy=perfil-usuario]").select(perfil);
  cy.intercept("GET", "/api/jogos/consulta*").as("consultaJogos");
  cy.get("[data-cy=nav-jogos]").should("be.visible").click();
  cy.wait("@consultaJogos");
  cy.get("[data-cy=linha-jogo]").should("have.length.greaterThan", 0);
}

function filtrarPorCodigo(codigo) {
  cy.get("[data-cy=mais-filtros-jogos] summary").click();
  cy.get("[data-cy=filtro-jogo-codigo]").clear().type(codigo);
  cy.intercept("GET", "/api/jogos/consulta*").as("filtro");
  cy.get("[data-cy=btn-filtrar-jogos]").click();
  cy.wait("@filtro");
  cy.get("[data-cy=linha-jogo]").should("have.length", 1);
}

const linhaDoJogo = (codigo) => cy.get(`[data-cy=linha-jogo][data-codigo="${codigo}"]`);

/** Preenche o formulário de cadastro com todos os dados do RN0011. */
function preencherCadastro({ titulo, codigoBarras, custo = "80,00", grupo = "Catálogo", adicionais = [] }) {
  cy.get("[data-cy=jogo-titulo]").clear().type(titulo);
  cy.get("[data-cy=jogo-plataforma]").clear().type("PC");
  cy.get("[data-cy=jogo-edicao]").clear().type("Deluxe");
  cy.get("[data-cy=jogo-ano]").clear().type("2025");
  cy.get("[data-cy=jogo-desenvolvedora]").clear().type("Estúdio Aurora");
  cy.get("[data-cy=jogo-distribuidora]").clear().type("Distribuidora Boreal");
  cy.get("[data-cy=jogo-classificacao]").select("14");
  cy.get("[data-cy=jogo-codigo-produto]").clear().type("PC-77001");
  cy.get("[data-cy=jogo-codigo-barras]").clear().type(codigoBarras);
  cy.get("[data-cy=jogo-quantidade-midias]").clear().type("2");
  cy.get("[data-cy=jogo-genero]").clear().type("RPG").blur();
  adicionais.forEach((c) => cy.get(`[data-cy=jogo-categoria-adicional][value="${c}"]`).check());
  cy.get("[data-cy=jogo-sinopse]").clear().type("Aventura em mundo aberto criada pelos testes automatizados.");
  cy.get("[data-cy=jogo-altura]").clear().type("19");
  cy.get("[data-cy=jogo-largura]").clear().type("13,5");
  cy.get("[data-cy=jogo-profundidade]").clear().type("1,5");
  cy.get("[data-cy=jogo-peso]").clear().type("0,2");
  cy.get("[data-cy=jogo-grupo]").find("option").contains(grupo).then((o) => cy.get("[data-cy=jogo-grupo]").select(o.val()));
  cy.get("[data-cy=jogo-valor-custo]").clear().type(custo);
}

describe("Gestão de jogos e estoque — RF0011 a RF0016 / RF0051 / RF0052", () => {

  // =====================================================================
  // Roteiro 1 — Cadastro completo do jogo
  // =====================================================================
  describe("Roteiro 1 — RF0011 / RN0011 / RN0012 / RN0013 — Cadastro do jogo", () => {

    it("RF0011 — cadastra um jogo com todos os dados, várias categorias, código único e preço pela margem do grupo", () => {
      const titulo = `Aurora Chronicles ${unico()}`;
      abrirJogos();
      cy.get("[data-cy=btn-novo-jogo]").click();
      cy.get("[data-cy=modal-jogo]").should("be.visible");
      preencherCadastro({ titulo, codigoBarras: eanUnico(), custo: "80,00", adicionais: ["Ação", "Aventura"] });
      // RN0013 — Catálogo tem 35% de margem: 80,00 × 1,35 = 108,00
      cy.get("[data-cy=preco-previsto]").should("have.text", "R$ 108,00");
      cy.intercept("POST", "/api/jogos").as("cadastro");
      cy.get("[data-cy=btn-salvar-jogo]").click();
      cy.wait("@cadastro").its("response.statusCode").should("eq", 201);
      cy.get("[data-cy=mensagem]").should("have.class", "sucesso").and("contain.text", "R$ 108,00").and("contain.text", "Catálogo");

      cy.get("@cadastro").its("response.body").then((jogo) => {
        expect(jogo.codigo).to.match(/^JOG-\d{6}$/);
        expect(jogo.genero).to.eq("RPG");
        expect(jogo.categorias).to.have.members(["RPG", "Ação", "Aventura"]);
        expect(jogo.estoque).to.eq(0);
        expect(jogo.preco).to.eq(108);
        expect(jogo).to.include({ edicao: "Deluxe", codigoProduto: "PC-77001", quantidadeMidias: 2, ano: 2025, distribuidora: "Distribuidora Boreal" });
        filtrarPorCodigo(jogo.codigo);
        linhaDoJogo(jogo.codigo).within(() => {
          cy.get("[data-cy=jogo-categorias]").should("contain.text", "RPG").and("contain.text", "Ação").and("contain.text", "Aventura");
          cy.get("[data-cy=jogo-preco-linha]").should("have.text", "R$ 108,00");
          cy.get("[data-cy=jogo-estoque-linha]").should("have.text", "0");
          cy.get("[data-cy=jogo-situacao]").should("have.text", "ATIVO");
        });
      });
    });

    it("RF0011 / RN0011 — campos obrigatórios em branco são recusados", () => {
      abrirJogos();
      cy.get("[data-cy=btn-novo-jogo]").click();
      cy.get("[data-cy=btn-salvar-jogo]").click();
      cy.get("[data-cy=mensagem]").should("have.class", "erro")
        .and("contain.text", "Título é obrigatório").and("contain.text", "Sinopse é obrigatória")
        .and("contain.text", "Código de barras é obrigatório").and("contain.text", "Grupo de precificação é obrigatório");
      cy.get("[data-cy=modal-jogo]").should("be.visible");
    });

    it("RN0013 — o cadastro exige o valor de custo para formar o preço", () => {
      abrirJogos();
      cy.get("[data-cy=btn-novo-jogo]").click();
      preencherCadastro({ titulo: `Sem Custo ${unico()}`, codigoBarras: eanUnico() });
      cy.get("[data-cy=jogo-valor-custo]").clear();
      cy.get("[data-cy=btn-salvar-jogo]").click();
      cy.get("[data-cy=mensagem]").should("have.class", "erro").and("contain.text", "[RN0013]").and("contain.text", "valor de custo");
    });

    it("RF0011 — não aceita código de barras repetido nem o mesmo jogo na mesma plataforma e edição", () => {
      cadastrarJogoViaApi().then((existente) => {
        abrirJogos();
        cy.get("[data-cy=btn-novo-jogo]").click();
        preencherCadastro({ titulo: `Duplicado ${unico()}`, codigoBarras: existente.codigoBarras });
        cy.get("[data-cy=btn-salvar-jogo]").click();
        cy.get("[data-cy=mensagem]").should("contain.text", "[RF0011]").and("contain.text", existente.codigoBarras);

        cy.request({ method: "POST", url: `${API}/jogos`, headers: ADMIN, failOnStatusCode: false,
          body: { ...dadosDoJogo({ titulo: existente.titulo, grupoPrecificacaoId: existente.grupoPrecificacaoId }), valorCusto: 50 } })
          .then((r) => {
            expect(r.status).to.eq(422);
            expect(r.body.codigoRegra).to.eq("RF0011");
          });
      });
    });

    it("RN0012 — o grupo de precificação define a margem: o mesmo custo gera preços diferentes por grupo", () => {
      cadastrarJogoViaApi({ custo: 40, grupo: "Independentes" }).then((indie) => {
        cadastrarJogoViaApi({ custo: 40, grupo: "Lançamentos" }).then((lancamento) => {
          expect(indie.preco).to.eq(50);       // 40 × 1,25
          expect(lancamento.preco).to.eq(58);  // 40 × 1,45
        });
      });
    });
  });

  // =====================================================================
  // Roteiro 2 — Consulta com filtros
  // =====================================================================
  describe("Roteiro 2 — RF0015 — Consulta de jogos", () => {

    it("RF0015 — filtros isolados: código, título, categoria adicional, plataforma e situação", () => {
      const categoriaExtra = `Cooperativo ${unico()}`;
      cadastrarJogoViaApi({ genero: "Estratégia", categoriasAdicionais: [categoriaExtra] }).then((jogo) => {
        cy.request({ url: `${API}/jogos/consulta?codigo=${jogo.codigo}`, headers: ADMIN }).its("body")
          .should((r) => expect(r.map((j) => j.id)).to.deep.equal([jogo.id]));
        cy.request({ url: `${API}/jogos/consulta?titulo=${encodeURIComponent(jogo.titulo.slice(0, 12))}`, headers: ADMIN }).its("body")
          .should((r) => expect(r.map((j) => j.id)).to.include(jogo.id));
        cy.request({ url: `${API}/jogos/consulta?categoria=${encodeURIComponent(categoriaExtra)}`, headers: ADMIN }).its("body")
          .should((r) => expect(r.map((j) => j.id)).to.deep.equal([jogo.id]));
        cy.request({ url: `${API}/jogos/consulta?plataforma=${encodeURIComponent("PlayStation 5")}`, headers: ADMIN }).its("body")
          .should((r) => {
            expect(r.length).to.be.greaterThan(1);
            r.forEach((j) => expect(j.plataforma).to.eq("PlayStation 5"));
          });
        cy.request({ url: `${API}/jogos/consulta?situacao=ATIVO`, headers: ADMIN }).its("body")
          .should((r) => r.forEach((j) => expect(j.ativo).to.eq(true)));
      });
    });

    it("RF0015 — filtros combinados pela tela: categoria + plataforma + situação", () => {
      abrirJogos();
      cy.get("[data-cy=filtro-jogo-categoria]").select("RPG");
      cy.get("[data-cy=filtro-jogo-plataforma]").select("PlayStation 5");
      cy.get("[data-cy=filtro-jogo-situacao]").select("ATIVO");
      cy.intercept("GET", "/api/jogos/consulta*").as("filtro");
      cy.get("[data-cy=btn-filtrar-jogos]").click();
      cy.wait("@filtro").its("request.url").should("include", "categoria=RPG").and("include", "situacao=ATIVO");
      cy.get("[data-cy=linha-jogo]").should("have.length.greaterThan", 0).each(($l) => {
        cy.wrap($l).find("[data-cy=jogo-categorias]").should("contain.text", "RPG");
        cy.wrap($l).should("contain.text", "PlayStation 5");
        cy.wrap($l).find("[data-cy=jogo-situacao]").should("have.text", "ATIVO");
      });
    });

    it("RNF0011 — a consulta de jogos responde em até 1 segundo", () => {
      const inicio = Date.now();
      cy.request({ url: `${API}/jogos/consulta`, headers: ADMIN }).then(() => expect(Date.now() - inicio).to.be.lessThan(1000));
    });
  });

  // =====================================================================
  // Roteiro 3 — Alteração e validação da margem
  // =====================================================================
  describe("Roteiro 3 — RF0014 / RN0014 — Alteração do jogo e preço dentro da margem", () => {

    it("RF0014 — altera os dados cadastrais do jogo", () => {
      cadastrarJogoViaApi({ custo: 100 }).then((jogo) => {
        abrirJogos();
        filtrarPorCodigo(jogo.codigo);
        linhaDoJogo(jogo.codigo).find("[data-cy=btn-editar-jogo]").click();
        cy.get("[data-cy=modal-jogo-titulo]").should("contain.text", "Alterar");
        cy.get("[data-cy=jogo-edicao]").clear().type("Edição de Colecionador");
        cy.get("[data-cy=jogo-sinopse]").clear().type("Sinopse revisada pelo administrador.");
        cy.get("[data-cy=jogo-preco]").clear().type("149,90");
        cy.get("[data-cy=btn-salvar-jogo]").click();
        cy.get("[data-cy=mensagem]").should("have.class", "sucesso").and("contain.text", "R$ 149,90");
        cy.request({ url: `${API}/jogos/${jogo.id}`, headers: ADMIN }).its("body")
          .should("include", { edicao: "Edição de Colecionador", sinopse: "Sinopse revisada pelo administrador.", preco: 149.9 });
      });
    });

    it("RN0014 — o administrador não consegue baixar o preço para menos que custo + margem", () => {
      cadastrarJogoViaApi({ custo: 100 }).then((jogo) => {
        abrirJogos();
        filtrarPorCodigo(jogo.codigo);
        linhaDoJogo(jogo.codigo).find("[data-cy=btn-editar-jogo]").click();
        cy.get("[data-cy=preco-minimo]").should("have.text", "R$ 135,00");
        cy.get("[data-cy=jogo-justificativa-preco]").should("not.be.visible");
        cy.get("[data-cy=jogo-preco]").clear().type("119,90");
        cy.get("[data-cy=btn-salvar-jogo]").click();
        cy.get("[data-cy=mensagem]").should("have.class", "erro").and("contain.text", "[RN0014]").and("contain.text", "gerente de vendas");
        cy.request({ url: `${API}/jogos/${jogo.id}`, headers: ADMIN }).its("body.preco").should("eq", 135);
      });
    });

    it("RN0014 — o gerente de vendas autoriza o preço abaixo da margem informando a justificativa", () => {
      cadastrarJogoViaApi({ custo: 100 }).then((jogo) => {
        abrirJogos("GERENTE_VENDAS");
        filtrarPorCodigo(jogo.codigo);
        linhaDoJogo(jogo.codigo).find("[data-cy=btn-editar-jogo]").click();
        cy.get("[data-cy=jogo-preco]").clear().type("119,90");
        cy.get("[data-cy=btn-salvar-jogo]").click();
        cy.get("[data-cy=mensagem]").should("contain.text", "[RN0014]").and("contain.text", "justificativa");

        cy.get("[data-cy=jogo-justificativa-preco]").should("be.visible").type("Queima de estoque da campanha de fim de ano");
        cy.get("[data-cy=btn-salvar-jogo]").click();
        cy.get("[data-cy=mensagem]").should("have.class", "sucesso").and("contain.text", "R$ 119,90");
        cy.request("/api/auditoria").its("body").should((logs) => {
          const log = logs.find((l) => l.entidade === "Jogo" && l.entidadeId === jogo.id && l.operacao === "UPDATE");
          expect(log, "log da alteração").to.exist;
          expect(log.dadoAlterado).to.contain("autorizado pelo gerente de vendas").and.contain("Queima de estoque");
        });
      });
    });
  });

  // =====================================================================
  // Roteiro 4 — Inativação e ativação manuais
  // =====================================================================
  describe("Roteiro 4 — RF0012 / RF0016 / RN0015 / RN0017 — Inativar e ativar", () => {

    it("RF0012 / RN0015 — inativa com categoria e justificativa; o jogo sai da loja", () => {
      criarJogo({ preco: 80, estoque: 3 }).then((jogo) => {
        abrirJogos();
        filtrarPorCodigo(jogo.codigo);
        linhaDoJogo(jogo.codigo).find("[data-cy=btn-inativar-jogo]").click();
        cy.get("[data-cy=modal-situacao-jogo]").should("be.visible");
        cy.get("[data-cy=btn-confirmar-situacao]").click();
        cy.get("[data-cy=mensagem]").should("contain.text", "[RN0015]").and("contain.text", "categoria");

        cy.get("[data-cy=situacao-categoria]").select("DESCONTINUADO");
        cy.get("[data-cy=btn-confirmar-situacao]").click();
        cy.get("[data-cy=mensagem]").should("contain.text", "[RN0015]").and("contain.text", "justificativa");

        cy.get("[data-cy=situacao-justificativa]").type("Distribuidora encerrou a produção desta edição.");
        cy.get("[data-cy=btn-confirmar-situacao]").click();
        cy.get("[data-cy=mensagem]").should("have.class", "sucesso").and("contain.text", "inativado");
        linhaDoJogo(jogo.codigo).find("[data-cy=jogo-situacao]").should("have.text", "INATIVO");
        cy.request("/api/jogos").its("body").should((catalogo) => expect(catalogo.map((j) => j.id)).not.to.include(jogo.id));
      });
    });

    it("RF0016 / RN0017 — ativa com categoria e justificativa e mantém o histórico", () => {
      criarJogo({ preco: 80, estoque: 3 }).then((jogo) => {
        cy.request({ method: "PATCH", url: `${API}/jogos/${jogo.id}/inativar`, headers: ADMIN,
          body: { categoria: "PROBLEMA_DE_QUALIDADE", justificativa: "Lote com defeito de mídia." } });
        abrirJogos();
        filtrarPorCodigo(jogo.codigo);
        linhaDoJogo(jogo.codigo).find("[data-cy=btn-ativar-jogo]").click();
        cy.get("[data-cy=situacao-jogo-titulo]").should("have.text", "Ativar jogo");
        cy.get("[data-cy=situacao-justificativa]").type("Lote substituído pela distribuidora.");
        cy.get("[data-cy=btn-confirmar-situacao]").click();
        cy.get("[data-cy=mensagem]").should("contain.text", "[RN0017]").and("contain.text", "categoria");
        cy.get("[data-cy=situacao-categoria]").select("CADASTRO_CORRIGIDO");
        cy.get("[data-cy=btn-confirmar-situacao]").click();
        cy.get("[data-cy=mensagem]").should("have.class", "sucesso").and("contain.text", "ativado");
        linhaDoJogo(jogo.codigo).find("[data-cy=jogo-situacao]").should("have.text", "ATIVO");

        linhaDoJogo(jogo.codigo).find("[data-cy=btn-inativar-jogo]").click();
        cy.get("[data-cy=linha-situacao]").should("have.length", 2);
        cy.get("[data-cy=situacao-justificativa-linha]").first().should("have.text", "Lote substituído pela distribuidora.");
        cy.get("[data-cy=situacao-justificativa-linha]").last().should("have.text", "Lote com defeito de mídia.");
        cy.get("[data-cy=btn-fechar-situacao]").click();
      });
    });

    it("RF0012 / RF0016 — não inativa um jogo já inativo nem ativa um jogo já ativo", () => {
      criarJogo({ preco: 80, estoque: 3 }).then((jogo) => {
        cy.request({ method: "PATCH", url: `${API}/jogos/${jogo.id}/ativar`, headers: ADMIN, failOnStatusCode: false,
          body: { categoria: "OUTRO", justificativa: "Teste de ativação." } })
          .then((r) => expect(r.body.codigoRegra).to.eq("RF0016"));
        cy.request({ method: "PATCH", url: `${API}/jogos/${jogo.id}/inativar`, headers: ADMIN,
          body: { categoria: "OUTRO", justificativa: "Teste de inativação." } });
        cy.request({ method: "PATCH", url: `${API}/jogos/${jogo.id}/inativar`, headers: ADMIN, failOnStatusCode: false,
          body: { categoria: "OUTRO", justificativa: "Teste de inativação." } })
          .then((r) => expect(r.body.codigoRegra).to.eq("RF0012"));
      });
    });
  });

  // =====================================================================
  // Roteiro 5 — Inativação automática
  // =====================================================================
  describe("Roteiro 5 — RF0013 / RN0016 — Inativação automática", () => {

    it("RF0013 — inativa os jogos sem estoque e sem vendas no período, com a categoria FORA DE MERCADO", () => {
      cadastrarJogoViaApi().then((semEstoque) => {
        criarJogo({ preco: 80, estoque: 5 }).then((comEstoque) => {
          abrirJogos();
          cy.get("[data-cy=param-inativacao-valor]").should("have.value", "100,00");
          cy.get("[data-cy=param-inativacao-dias]").should("have.value", "90");
          cy.intercept("POST", "/api/jogos/inativacao-automatica").as("auto");
          cy.get("[data-cy=btn-executar-inativacao]").click();
          cy.wait("@auto").its("response.body").then((r) => {
            const ids = r.inativados.map((j) => j.id);
            expect(ids).to.include(semEstoque.id);
            expect(ids).not.to.include(comEstoque.id);
          });
          cy.get("[data-cy=resultado-inativacao]").should("be.visible").and("contain.text", semEstoque.codigo);
          cy.request({ url: `${API}/jogos/${semEstoque.id}`, headers: ADMIN }).its("body")
            .should("include", { ativo: false, categoriaInativacao: "FORA DE MERCADO" });
          cy.request({ url: `${API}/jogos/${semEstoque.id}/situacoes`, headers: ADMIN }).its("body")
            .should((h) => expect(h[0]).to.include({ tipo: "INATIVACAO", automatica: true }));
          cy.request({ url: `${API}/jogos/${comEstoque.id}`, headers: ADMIN }).its("body.ativo").should("eq", true);
        });
      });
    });

    it("RF0013 — valor mínimo e período da inativação automática são parametrizáveis e validados", () => {
      abrirJogos();
      cy.get("[data-cy=param-inativacao-dias]").clear().type("0");
      cy.get("[data-cy=btn-salvar-param-inativacao]").click();
      cy.get("[data-cy=mensagem]").should("have.class", "erro").and("contain.text", "RF0013");
      cy.get("[data-cy=param-inativacao-valor]").clear().type("150,00");
      cy.get("[data-cy=param-inativacao-dias]").clear().type("60");
      cy.get("[data-cy=btn-salvar-param-inativacao]").click();
      cy.get("[data-cy=mensagem]").should("have.class", "sucesso");
      cy.request(`${API}/parametros`).its("body").should((p) => {
        expect(p.find((x) => x.chave === "INATIVACAO_VALOR_MINIMO_VENDAS").valor).to.eq("150.00");
        expect(p.find((x) => x.chave === "INATIVACAO_PERIODO_DIAS").valor).to.eq("60");
      });
      // volta ao padrão para os demais cenários
      cy.request({ method: "PUT", url: `${API}/parametros/INATIVACAO_VALOR_MINIMO_VENDAS`, headers: ADMIN, body: { valor: "100.00" } });
      cy.request({ method: "PUT", url: `${API}/parametros/INATIVACAO_PERIODO_DIAS`, headers: ADMIN, body: { valor: "90" } });
    });
  });

  // =====================================================================
  // Roteiro 6 — Entrada em estoque
  // =====================================================================
  describe("Roteiro 6 — RF0051 / RF0052 / RN0050 / RN0051 / RN0061 / RN0062 / RNF0064 — Entrada em estoque", () => {

    it("RN0061 / RN0062 / RNF0064 / RN0050 — entradas sem quantidade válida, custo, fornecedor ou data são recusadas", () => {
      cadastrarJogoViaApi({ custo: 100 }).then((jogo) => {
        abrirJogos();
        filtrarPorCodigo(jogo.codigo);
        linhaDoJogo(jogo.codigo).find("[data-cy=btn-entrada-jogo]").click();
        cy.get("[data-cy=modal-entrada]").should("be.visible");
        const tentar = (campos, regra) => {
          cy.get("[data-cy=entrada-quantidade]").clear();
          cy.get("[data-cy=entrada-valor-custo]").clear();
          cy.get("[data-cy=entrada-fornecedor]").clear();
          cy.get("[data-cy=entrada-data]").clear();
          Object.entries(campos).forEach(([cyCampo, valor]) => cy.get(`[data-cy=${cyCampo}]`).type(valor));
          cy.get("[data-cy=btn-registrar-entrada]").click();
          cy.get("[data-cy=mensagem]").should("have.class", "erro").and("contain.text", `[${regra}]`);
        };
        tentar({ "entrada-quantidade": "0", "entrada-valor-custo": "90,00", "entrada-fornecedor": "Boreal", "entrada-data": HOJE }, "RN0061");
        tentar({ "entrada-quantidade": "5", "entrada-fornecedor": "Boreal", "entrada-data": HOJE }, "RN0062");
        tentar({ "entrada-quantidade": "5", "entrada-valor-custo": "90,00", "entrada-data": HOJE }, "RN0050");
        tentar({ "entrada-quantidade": "5", "entrada-valor-custo": "90,00", "entrada-fornecedor": "Boreal" }, "RNF0064");
        tentar({ "entrada-quantidade": "5", "entrada-valor-custo": "90,00", "entrada-fornecedor": "Boreal", "entrada-data": AMANHA }, "RN0050");
        cy.get("[data-cy=linha-entrada]").should("not.exist");
        cy.request({ url: `${API}/jogos/${jogo.id}`, headers: ADMIN }).its("body.estoque").should("eq", 0);
      });
    });

    it("RF0051 / RF0052 — a entrada soma ao estoque; custo maior recalcula o preço e custo menor o mantém", () => {
      cadastrarJogoViaApi({ custo: 100 }).then((jogo) => {
        abrirJogos();
        filtrarPorCodigo(jogo.codigo);
        linhaDoJogo(jogo.codigo).find("[data-cy=btn-entrada-jogo]").click();
        const registrar = (quantidade, custo) => {
          cy.get("[data-cy=entrada-quantidade]").clear().type(quantidade);
          cy.get("[data-cy=entrada-valor-custo]").clear().type(custo);
          cy.get("[data-cy=entrada-fornecedor]").clear().type("Distribuidora Boreal");
          cy.get("[data-cy=btn-registrar-entrada]").click();
        };
        registrar("10", "100,00");
        cy.get("[data-cy=mensagem]").should("have.class", "sucesso").and("contain.text", "10 unidade(s)").and("contain.text", "R$ 135,00");
        registrar("5", "120,00"); // maior custo: 120 × 1,35 = 162,00 para todos os itens
        cy.get("[data-cy=mensagem]").should("contain.text", "R$ 162,00");
        registrar("4", "90,00");  // custo menor: mantém o preço do maior custo
        cy.get("[data-cy=mensagem]").should("contain.text", "R$ 162,00");
        cy.get("[data-cy=linha-entrada]").should("have.length", 3);
        cy.get("[data-cy=entrada-jogo-nome]").should("contain.text", "estoque atual 19");
        cy.get("[data-cy=btn-fechar-entrada]").click();
        linhaDoJogo(jogo.codigo).within(() => {
          cy.get("[data-cy=jogo-estoque-linha]").should("have.text", "19");
          cy.get("[data-cy=jogo-preco-linha]").should("have.text", "R$ 162,00");
        });
        cy.request("/api/auditoria").its("body").should((logs) => {
          const entradas = logs.filter((l) => l.entidade === "EntradaEstoque" && l.dadoAlterado.includes(jogo.codigo));
          expect(entradas, "entradas no log de auditoria").to.have.length(3);
        });
      });
    });

    it("RN0014 / RF0052 — margem do grupo alterada vale para os próximos cálculos de preço", () => {
      grupoPorNome("Independentes").then((g) => {
        abrirJogos();
        cy.get(`[data-cy=linha-grupo][data-grupo-id="${g.id}"] [data-cy=input-margem]`).clear().type("30");
        cy.get(`[data-cy=linha-grupo][data-grupo-id="${g.id}"] [data-cy=btn-salvar-margem]`).click();
        cy.get("[data-cy=mensagem]").should("have.class", "sucesso").and("contain.text", "30%");
        cadastrarJogoViaApi({ custo: 100, grupo: "Independentes" }).its("preco").should("eq", 130);
        cy.request({ method: "PUT", url: `${API}/grupos-precificacao/${g.id}`, headers: ADMIN, body: { margemLucro: 25 } });
      });
    });
  });

  // =====================================================================
  // Roteiro 7 — Perfis de acesso
  // =====================================================================
  describe("Roteiro 7 — Acesso — Jogos e estoque só para administrador e gerente de vendas", () => {

    it("a aba Jogos aparece para o administrador e o gerente de vendas, e não para o cliente; a API recusa o cliente", () => {
      cy.visit("/index.html");
      cy.get("[data-cy=perfil-usuario]").select("CLIENTE");
      cy.get("[data-cy=nav-jogos]").should("not.be.visible");
      cy.get("[data-cy=perfil-usuario]").select("GERENTE_VENDAS");
      cy.get("[data-cy=nav-jogos]").should("be.visible");
      cy.get("[data-cy=perfil-usuario]").select("ADMINISTRADOR");
      cy.get("[data-cy=nav-jogos]").should("be.visible");
      cadastrarJogoViaApi().then((jogo) => {
        [
          ["POST", `${API}/jogos/${jogo.id}/entradas`, { quantidade: 1, valorCusto: 10, fornecedor: "X", dataEntrada: HOJE }],
          ["PATCH", `${API}/jogos/${jogo.id}/inativar`, { categoria: "OUTRO", justificativa: "Tentativa do cliente" }],
          ["PUT", `${API}/grupos-precificacao/1`, { margemLucro: 1 }],
          ["POST", `${API}/jogos/inativacao-automatica`, null],
        ].forEach(([method, url, body]) =>
          cy.request({ method, url, body, headers: CLIENTE, failOnStatusCode: false }).its("status").should("eq", 403));
      });
    });
  });
});

// =====================================================================
// Análise de vendas — itens restantes do DRS
// =====================================================================
describe("Análise de vendas — RF0058 / RNF0044 / RN0074", () => {

  function abrirAnalise() {
    cy.visit("/index.html");
    cy.get("[data-cy=perfil-usuario]").select("ADMINISTRADOR");
    cy.get("[data-cy=nav-analise]").click();
    cy.get("[data-cy=categoria-check]").should("have.length.greaterThan", 0);
  }

  function consultar(categorias, criterio = "SOMENTE_ENTREGUE") {
    const inicio = iso(new Date(new Date().getFullYear(), new Date().getMonth() - 2, 1));
    cy.get("[data-cy=analise-inicio]").clear().type(inicio);
    cy.get("[data-cy=analise-fim]").clear().type(HOJE);
    cy.get("[data-cy=analise-criterio]").select(criterio);
    cy.get("[data-cy=categoria-check]").uncheck({ multiple: true });
    categorias.forEach((c) => cy.get(`[data-cy=categoria-check][value="${c}"]`).check());
    cy.intercept("GET", "/api/analises/vendas-por-categoria?*").as("consulta");
    cy.get("[data-cy=btn-consultar-analise]").click();
    return cy.wait("@consulta").its("response.body");
  }

  it("RNF0044 — os valores do eixo Y do gráfico usam o formato monetário R$ 1.000,00", () => {
    abrirAnalise();
    consultar(["RPG", "Ação"]);
    cy.get("[data-cy=eixo-y-rotulo]").should("have.length", 5).each(($r) => {
      expect($r.text().replace(/ /g, " ")).to.match(/^R\$ \d{1,3}(\.\d{3})*,\d{2}$/);
    });
  });

  it("RF0058 — exporta os dados do gráfico em planilha (CSV com mês, categoria e valor)", () => {
    abrirAnalise();
    consultar(["RPG", "Ação"]).then((h) => {
      cy.get("[data-cy=btn-exportar-analise]").click();
      cy.get("[data-cy=mensagem]").should("have.class", "sucesso").and("contain.text", "Planilha");
      const params = new URLSearchParams({ inicio: h.inicio, fim: h.fim, criterio: "SOMENTE_ENTREGUE" });
      ["RPG", "Ação"].forEach((c) => params.append("categorias", c));
      cy.request({ url: `${API}/analises/vendas-por-categoria/planilha?${params}`, headers: ADMIN }).then((r) => {
        expect(r.headers["content-type"]).to.contain("text/csv");
        expect(r.headers["content-disposition"]).to.contain("attachment").and.contain(".csv");
        const linhas = r.body.replace(/^﻿/, "").trim().split(/\r?\n/);
        expect(linhas[0]).to.eq("Período;Categoria;Mês;Valor de venda (R$);Status considerados");
        const rpg = h.series.find((s) => s.categoria === "RPG");
        const total = linhas.find((l) => l.includes(";RPG;Total;"));
        expect(total, "linha de total da categoria").to.contain(Number(rpg.total).toFixed(2).replace(".", ","));
        expect(linhas.filter((l) => l.includes(";RPG;") && !l.includes("Total"))).to.have.length(h.meses.length);
      });
    });
  });

  it("RF0058 — a planilha é restrita ao administrador", () => {
    cy.request({ url: `${API}/analises/vendas-por-categoria/planilha?inicio=${HOJE}&fim=${HOJE}&categorias=RPG`, headers: CLIENTE,
      failOnStatusCode: false }).its("status").should("eq", 403);
  });

  it("RN0074 — no critério do DRS entram as compras APROVADA, EM TRANSPORTE e ENTREGUE; no padrão, só ENTREGUE", () => {
    const categoria = `Categoria RN0074 ${unico()}`;
    criarCliente().then((cliente) => criarCartao(cliente.id).then((cartao) =>
      criarJogo({ preco: 100, genero: categoria }).then((jogo) =>
        comprarViaApi(cliente.id, cartao.id, [{ jogoId: jogo.id, quantidade: 2 }]).then((pedido) => {
          aguardarStatusPedido(pedido.id, "APROVADA");
          abrirAnalise();
          consultar([categoria], "SOMENTE_ENTREGUE").then((h) => {
            expect(h.series[0].total).to.eq(0);
            expect(h.statusConsiderados).to.deep.equal(["ENTREGUE"]);
          });
          cy.get("[data-cy=analise-vazio]").should("be.visible");
          consultar([categoria], "RN0074").then((h) => {
            expect(h.series[0].total).to.eq(200);
            expect(h.statusConsiderados).to.deep.equal(["APROVADA", "EM TRANSPORTE", "ENTREGUE"]);
          });
          cy.get("[data-cy=analise-criterio-usado]").should("contain.text", "APROVADA, EM TRANSPORTE, ENTREGUE");
          cy.get("[data-cy=legenda-total]").should("have.text", moeda(200));
        }))));
  });
});

// =====================================================================
// Loja — detalhes do jogo com os dados do RN0011
// =====================================================================
describe("Loja — Detalhes do jogo (RN0011), busca no catálogo, recomendados e rodapé", () => {

  it("RN0011 — o cliente vê os dados completos do jogo e adiciona ao carrinho pelos detalhes", () => {
    criarCliente().then((cliente) => criarJogo({ preco: 80, estoque: 6, genero: "Aventura" }).then((jogo) => {
      cy.visit("/index.html");
      cy.get("[data-cy=perfil-usuario]").select("CLIENTE");
      cy.get("[data-cy=nav-loja]").click();
      cy.get("[data-cy=loja-cliente]").select(String(cliente.id));
      cy.get("[data-cy=tbody-catalogo]").should("have.attr", "data-pronto", "true");
      cy.get(`[data-cy=linha-jogo][data-jogo-id="${jogo.id}"] [data-cy=btn-detalhes-jogo]`).click();
      cy.get("[data-cy=modal-detalhes-jogo]").should("be.visible");
      cy.get("[data-cy=detalhes-titulo]").should("have.text", jogo.titulo);
      cy.get("[data-cy=detalhes-preco]").should("have.text", "R$ 80,00");
      cy.get("[data-cy=detalhes-sinopse]").should("have.text", jogo.sinopse);
      cy.get("[data-cy=detalhes-categorias]").should("contain.text", "Aventura");
      cy.get("[data-cy=detalhes-jogo-conteudo]").should("contain.text", jogo.codigo).and("contain.text", "17 × 13,5 × 1,4 cm");
      cy.get("[data-cy=detalhes-qtd]").clear().type("2");
      cy.get("[data-cy=btn-detalhes-adicionar]").click();
      cy.get("[data-cy=mensagem]").should("have.class", "sucesso").and("contain.text", "adicionado ao carrinho");
      cy.get(`[data-cy=linha-jogo][data-jogo-id="${jogo.id}"] [data-cy=disponivel-jogo]`).should("have.text", "4");
    }));
  });

  it("RF0015 — o cliente busca no catálogo da Loja pelo título e combina os filtros de categoria e plataforma", () => {
    criarCliente().then((cliente) => criarJogo({ preco: 60, estoque: 3, genero: "Aventura" }).then((jogo) => {
      cy.visit("/index.html");
      cy.get("[data-cy=perfil-usuario]").select("CLIENTE");
      cy.get("[data-cy=nav-loja]").click();
      cy.get("[data-cy=loja-cliente]").select(String(cliente.id));
      cy.get("[data-cy=tbody-catalogo]").should("have.attr", "data-pronto", "true");
      cy.get("[data-cy=linha-jogo]").its("length").then((total) => {
        cy.get("[data-cy=loja-total-catalogo]").should("have.text", `${total} jogos`);

        // busca pelo título, sem diferenciar maiúsculas
        cy.get("[data-cy=loja-busca]").type(jogo.titulo.toUpperCase());
        cy.get("[data-cy=linha-jogo]:visible").should("have.length", 1)
          .and("have.attr", "data-jogo-id", String(jogo.id));
        cy.get("[data-cy=loja-total-catalogo]").should("have.text", `1 de ${total} jogos`);

        // categoria + plataforma: todas as linhas visíveis atendem aos dois filtros
        cy.get("[data-cy=btn-limpar-busca-catalogo]").click();
        cy.get("[data-cy=linha-jogo]:visible").should("have.length", total);
        cy.get("[data-cy=loja-filtro-categoria]").select("Aventura");
        cy.get("[data-cy=loja-filtro-plataforma]").select("PlayStation 5");
        cy.get(`[data-cy=linha-jogo][data-jogo-id="${jogo.id}"]`).should("be.visible");
        cy.get("[data-cy=linha-jogo]:visible").each(($tr) => {
          expect($tr.find("td").eq(1).text()).to.contain("PlayStation 5");
          expect($tr.find("td").eq(2).text()).to.contain("Aventura");
        });

        // sem resultado
        cy.get("[data-cy=loja-busca]").type("zzz-nenhum-jogo-zzz");
        cy.get("[data-cy=linha-jogo]:visible").should("have.length", 0);
        cy.get("[data-cy=loja-total-catalogo]").should("have.text", `0 de ${total} jogos`);
      });
    }));
  });

  it("RNF0044 — a Loja mostra jogos recomendados para o cliente, que abrem nos detalhes, e o rodapé do sistema", () => {
    criarCliente().then((cliente) => {
      cy.request({ method: "PUT", url: `${API}/clientes/${cliente.id}/preferencias`, headers: CLIENTE,
        body: { generos: ["RPG"], plataformas: ["PC"], orcamentoMaximo: 400, observacoes: "" } });
      cy.visit("/index.html");
      cy.get("[data-cy=perfil-usuario]").select("CLIENTE");
      cy.get("[data-cy=nav-loja]").click();
      cy.get("[data-cy=loja-cliente]").select(String(cliente.id));
      cy.get("[data-cy=lista-recomendados]").should("have.attr", "data-pronto", "true");
      cy.get("[data-cy=loja-recomendados]").should("be.visible");
      cy.get("[data-cy=card-recomendado]").should("have.length.within", 1, 4);
      // as preferências do perfil (RPG no PC) puxam a primeira recomendação
      cy.get("[data-cy=card-recomendado]").first().should("contain.text", "PC").and("contain.text", "RPG");
      cy.get("[data-cy=card-recomendado]").first().find("[data-cy=recomendado-titulo]").invoke("text").then((titulo) => {
        cy.get("[data-cy=card-recomendado]").first().find("[data-cy=btn-recomendado-detalhes]").click();
        cy.get("[data-cy=modal-detalhes-jogo]").should("be.visible");
        cy.get("[data-cy=detalhes-titulo]").should("have.text", titulo);
        cy.get("[data-cy=btn-fechar-detalhes-jogo]").click();
      });
      cy.get("[data-cy=rodape]").should("be.visible").and("contain.text", "Nexus");
    });
  });
});
