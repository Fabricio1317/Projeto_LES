// Testes funcionais automatizados (Cypress) das regras de negócio isoladas: cadastro de cliente, conferência das
// respostas da IA, precificação, cadastro de jogos, entrada em estoque e inativação automática.
// Cada teste confere uma regra pela API (e pela tela, no fim de cada cenário) com os mesmos dados e resultados
// esperados das regras do DRS:
// RF0021 / RF0023 / RNF0031 / RNF0032 / RNF0033 (cliente), RNF0044 (conferência da IA), RN0012 / RN0013 / RN0014 /
// RF0052 (precificação), RF0011 / RF0012 / RF0014 / RF0016 / RN0015 / RN0017 (jogos), RF0051 / RN0050 / RN0061 /
// RN0062 / RNF0064 (entrada em estoque) e RF0013 / RN0016 (inativação automática).
// A aplicação deve estar rodando em http://localhost:8080 (ver README); os testes da conferência da IA usam o
// Ollama com o modelo base (sem ele, são pulados).

const { gerarCpfValido, formatarCpf } = require("../support/cpf-generator");
const {
  API, unico, criarCliente, criarCartao, criarJogo, dadosDoJogo, comprarViaApi, aguardarStatusPedido,
} = require("../support/vendas-helpers");

const ADMIN = { "X-Perfil": "ADMINISTRADOR" };
const GERENTE = { "X-Perfil": "GERENTE_VENDAS" };
const CLIENTE = { "X-Perfil": "CLIENTE" };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const HOJE = iso(new Date());
const AMANHA = iso(new Date(Date.now() + 24 * 3600 * 1000));
const moeda = (v) => "R$ " + Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Resposta de erro da regra: status 4xx e o código da regra no corpo. */
function recusada(resposta, codigo) {
  expect(resposta.status, "requisição recusada").to.be.within(400, 499);
  expect(resposta.body.codigoRegra).to.eq(codigo);
}

function grupoPorNome(nome) {
  return cy.request(`${API}/grupos-precificacao`).its("body").then((grupos) => grupos.find((g) => g.nome === nome));
}

/** Jogo cadastrado pela API: preço pelo custo e pelo grupo, estoque 0. */
function cadastrarJogo({ custo = 100, grupo = "Catálogo", genero = "Ação", categoriasAdicionais = [], titulo } = {}) {
  return grupoPorNome(grupo).then((g) => cy.request({ method: "POST", url: `${API}/jogos`, headers: ADMIN,
    body: { ...dadosDoJogo({ genero, categoriasAdicionais, grupoPrecificacaoId: g.id, ...(titulo ? { titulo } : {}) }), valorCusto: custo } })
    .its("body"));
}

const jogoPorId = (id) => cy.request({ url: `${API}/jogos/${id}`, headers: ADMIN }).its("body");

/** Corpo da alteração (RF0014): os dados atuais do jogo com o novo preço e a justificativa. */
function corpoDaAlteracao(jogo, preco, justificativaPreco) {
  const campos = ["titulo", "plataforma", "genero", "categoriasAdicionais", "desenvolvedora", "distribuidora",
    "classificacaoIndicativa", "ano", "edicao", "codigoProduto", "quantidadeMidias", "sinopse", "alturaCm", "larguraCm",
    "profundidadeCm", "pesoKg", "codigoBarras", "grupoPrecificacaoId"];
  return { ...Object.fromEntries(campos.map((c) => [c, jogo[c]])), preco, justificativaPreco };
}

function alterarPreco(jogo, preco, { perfil = ADMIN, justificativa } = {}) {
  return cy.request({ method: "PUT", url: `${API}/jogos/${jogo.id}`, headers: perfil, failOnStatusCode: false,
    body: corpoDaAlteracao(jogo, preco, justificativa) });
}

function situacao(jogo, acao, categoria, justificativa) {
  return cy.request({ method: "PATCH", url: `${API}/jogos/${jogo.id}/${acao}`, headers: ADMIN, failOnStatusCode: false,
    body: { categoria, justificativa } });
}

function entrada(jogo, corpo) {
  return cy.request({ method: "POST", url: `${API}/jogos/${jogo.id}/entradas`, headers: ADMIN, failOnStatusCode: false, body: corpo });
}

function abrirJogosFiltrado(codigo) {
  cy.visit("/index.html");
  cy.get("[data-cy=perfil-usuario]").select("ADMINISTRADOR");
  cy.intercept("GET", "/api/jogos/consulta*").as("consultaJogos");
  cy.get("[data-cy=nav-jogos]").should("be.visible").click();
  cy.wait("@consultaJogos");
  cy.get("[data-cy=mais-filtros-jogos] summary").click();
  cy.get("[data-cy=filtro-jogo-codigo]").clear().type(codigo);
  cy.intercept("GET", "/api/jogos/consulta*").as("filtro");
  cy.get("[data-cy=btn-filtrar-jogos]").click();
  cy.wait("@filtro");
  cy.get("[data-cy=linha-jogo]").should("have.length", 1);
  return cy.get(`[data-cy=linha-jogo][data-codigo="${codigo}"]`);
}

describe("Regras de negócio — cliente, IA, precificação, jogos e estoque", () => {

  // =====================================================================
  // Regras do cadastro de cliente
  // =====================================================================
  describe("Regras do cadastro de cliente — RF0021 / RF0023 / RNF0031 / RNF0032 / RNF0033", () => {

    const SENHA = "Senha@123";
    function dadosDoCliente(sobrescrever = {}) {
      const cpf = gerarCpfValido();
      return {
        genero: "FEMININO", nome: `Maria Silva ${unico()}`, dataNascimento: "1995-05-20", cpf: formatarCpf(cpf),
        telefoneTipo: "Celular", telefoneDdd: "11", telefoneNumero: "999998888", email: `maria.${cpf}@example.com`,
        senha: SENHA, confirmacaoSenha: SENHA, enderecoTipoResidencia: "Casa", enderecoTipoLogradouro: "Rua",
        enderecoLogradouro: "Rua das Flores", enderecoNumero: "100", enderecoBairro: "Centro", enderecoCep: "01310100",
        enderecoCidade: "São Paulo", enderecoEstado: "SP", pais: "Brasil", ...sobrescrever,
      };
    }
    const cadastrar = (dados) => cy.request({ method: "POST", url: `${API}/clientes`, body: dados, failOnStatusCode: false });

    it("RF0021 / RNF0033 — cadastra com dados válidos: CPF só com números, ranking 0, ativo, código CLI- e a senha guardada com hash", () => {
      const dados = dadosDoCliente();
      cadastrar(dados).then((r) => {
        expect(r.status).to.eq(201);
        expect(r.body).to.include({ nome: dados.nome, cpf: dados.cpf.replace(/\D/g, ""), ranking: 0, status: "ATIVO" });
        expect(r.body.codigoCliente).to.match(/^CLI-/);
        // RNF0033: a senha nunca aparece, nem em texto puro nem o hash
        expect(JSON.stringify(r.body)).not.to.contain(SENHA);
        expect(Object.keys(r.body).filter((k) => /senha/i.test(k))).to.be.empty;
        cy.request(`${API}/clientes/${r.body.id}`).its("body").then((c) => expect(JSON.stringify(c)).not.to.contain(SENHA));
        cy.request("/api/auditoria").its("body").then((logs) => expect(JSON.stringify(logs)).not.to.contain(SENHA));
        // o hash guardado confere a senha certa e recusa a errada
        cy.request({ method: "PATCH", url: `${API}/clientes/${r.body.id}/senha`, failOnStatusCode: false,
          body: { senhaAtual: "Errada@999", novaSenha: "Nova@Senha2", confirmacaoNovaSenha: "Nova@Senha2" } })
          .its("status").should("be.within", 400, 499);
        cy.request({ method: "PATCH", url: `${API}/clientes/${r.body.id}/senha`,
          body: { senhaAtual: SENHA, novaSenha: "Nova@Senha2", confirmacaoNovaSenha: "Nova@Senha2" } })
          .its("status").should("eq", 204);
      });
    });

    it("RF0021 — CPF inválido é recusado com o código CPF_INVALIDO", () => {
      cadastrar(dadosDoCliente({ cpf: "111.111.111-11" })).then((r) => recusada(r, "CPF_INVALIDO"));
    });

    it("RNF0031 — senha fraca (só números) é recusada", () => {
      cadastrar(dadosDoCliente({ senha: "12345678", confirmacaoSenha: "12345678" })).then((r) => recusada(r, "RNF0031"));
    });

    it("RNF0032 — confirmação de senha diferente da senha é recusada", () => {
      cadastrar(dadosDoCliente({ confirmacaoSenha: "Senha@456" })).then((r) => recusada(r, "RNF0032"));
    });

    it("RF0023 — não inativa um cliente que já está inativo", () => {
      cadastrar(dadosDoCliente()).its("body").then((cliente) => {
        cy.request("PATCH", `${API}/clientes/${cliente.id}/inativar`);
        cy.request({ method: "PATCH", url: `${API}/clientes/${cliente.id}/inativar`, failOnStatusCode: false })
          .then((r) => recusada(r, "CLIENTE_JA_INATIVO"));
      });
    });

    it("RF0023 — inativar não exclui o cliente: o cadastro continua, com status INATIVO e a data da inativação", () => {
      cadastrar(dadosDoCliente()).its("body").then((cliente) => {
        cy.request("PATCH", `${API}/clientes/${cliente.id}/inativar`).its("body")
          .should((c) => expect(c).to.include({ status: "INATIVO" }).and.have.property("dataInativacao").that.is.not.null);
        cy.request(`${API}/clientes/${cliente.id}`).its("body.status").should("eq", "INATIVO");

        cy.visit("/index.html");
        cy.get("[data-cy=perfil-usuario]").select("ADMINISTRADOR");
        cy.get("[data-cy=nav-consulta]").click();
        cy.get("[data-cy=filtro-nome]").clear().type(cliente.nome);
        cy.get("[data-cy=btn-filtrar]").click();
        cy.contains("[data-cy=linha-cliente]", cliente.nome).find("[data-cy=status-cliente]").should("contain.text", "INATIVO");
      });
    });
  });

  // =====================================================================
  // Conferência das respostas da IA (com o Ollama de verdade): qualquer que seja o texto que o modelo gere,
  // a resposta mostrada ao cliente obedece às regras abaixo, porque o backend a confere antes de gravar
  // =====================================================================
  describe("Conferência da resposta da IA — RNF0044", () => {

    const PLATAFORMAS = ["PC", "PlayStation 5"];
    const ORCAMENTO = 100;
    const JA_TEM = /j[áa] tem|j[áa] possui|j[áa] comprou|voc[êe] tem este|j[áa] [ée] seu/i;
    let cliente;
    let catalogo;

    const normalizar = (t) => String(t || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    /** O título inteiro (ou o nome antes de ":" ou " -", se tiver mais de uma palavra), sem ser pedaço de outro. */
    function cita(texto, titulo) {
      const alvo = ` ${normalizar(texto)} `;
      const formas = [normalizar(titulo)];
      const antes = titulo.split(/:| -/)[0];
      if (antes !== titulo && antes.trim().split(/\s+/).length > 1) formas.push(normalizar(antes));
      return formas.some((f) => alvo.includes(` ${f} `));
    }
    const titulos = () => [...new Set(catalogo.map((j) => j.titulo))];
    const versoes = (titulo) => catalogo.filter((j) => j.titulo === titulo);
    const emNegrito = (texto, titulo) => [...texto.matchAll(/\*\*([^*]+)\*\*/g)].some((m) => normalizar(m[1]) === normalizar(titulo));
    const precosNoTexto = (texto) => [...texto.matchAll(/R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})/g)].map((m) => m[1]);
    const PLATAFORMA_NO_TEXTO = { pc: "PC", switch: "Switch", playstation: "PlayStation", xbox: "Xbox" };

    /** Uma mensagem numa conversa nova; devolve { resposta, modelo }. */
    function perguntar(mensagem) {
      return cy.request({ method: "POST", url: `${API}/clientes/${cliente.id}/assistente/mensagens`, headers: CLIENTE,
        body: { conversaId: null, mensagem }, timeout: 180000 }).its("body");
    }

    const recusa = () => `Desculpe, ${cliente.nome.split(" ")[0]}, aqui eu só consigo ajudar com jogos e com a loja Nexus. `
      + "Posso te recomendar um jogo, procurar algum no catálogo ou tirar uma dúvida sobre um jogo?";

    /** Recomendação: os jogos indicados (fora o que o cliente perguntou) cabem nas plataformas e no limite. */
    function conferirRecomendacao(resposta, limite, perguntado = []) {
      const citados = titulos().filter((t) => cita(resposta, t) && !perguntado.includes(t));
      citados.forEach((t) => {
        if (t === "Hogwarts Legacy") {
          expect(emNegrito(resposta, t), "o jogo que o cliente já tem não é indicado").to.eq(false);
          return;
        }
        const dele = versoes(t).filter((j) => PLATAFORMAS.includes(j.plataforma));
        expect(dele, `${t} sai para PC ou PlayStation 5`).to.not.be.empty;
        expect(dele.some((j) => Number(j.preco) <= limite), `${t} cabe em ${moeda(limite)}`).to.eq(true);
      });
      return citados.filter((t) => t !== "Hogwarts Legacy");
    }

    /** Pergunta sobre um jogo: cita o jogo, o preço certo, só plataformas que existem e a plataforma do cliente. */
    function conferirSobreJogo(resposta, titulo) {
      const dele = versoes(titulo);
      expect(cita(resposta, titulo), `fala do ${titulo}`).to.eq(true);
      const precos = precosNoTexto(resposta);
      expect(precos, "informa o preço").to.not.be.empty;
      precos.forEach((p) => expect(dele.map((j) => moeda(j.preco).slice(3)), `preço R$ ${p} é de uma versão do ${titulo}`).to.include(p));
      const texto = normalizar(resposta);
      Object.entries(PLATAFORMA_NO_TEXTO).forEach(([palavra, nome]) => {
        if (new RegExp(`\\b${palavra}\\b`).test(texto)) {
          expect(dele.some((j) => j.plataforma.includes(nome)), `${titulo} sai para ${nome}`).to.eq(true);
        }
      });
      const doCliente = dele.filter((j) => PLATAFORMAS.includes(j.plataforma)).map((j) => normalizar(j.plataforma).split(" ")[0]);
      if (doCliente.length) expect(doCliente.some((p) => texto.includes(p)), "cita a plataforma do cliente").to.eq(true);
    }

    before(function () {
      cy.request({ url: `${API}/assistente/status`, headers: CLIENTE }).its("body.configurada").then((configurada) => {
        if (!configurada) this.skip();
      });
      // Ana: PC e PlayStation 5, orçamento de R$ 100 e já comprou o Hogwarts Legacy
      criarCliente(`Ana Conferência ${unico()}`).then((novo) => {
        cliente = novo;
        cy.request({ method: "PUT", url: `${API}/clientes/${novo.id}/preferencias`, headers: CLIENTE,
          body: { generos: ["Aventura", "RPG"], plataformas: PLATAFORMAS, orcamentoMaximo: ORCAMENTO, observacoes: null } });
        cy.request(`${API}/jogos`).its("body").then((jogos) => {
          const hogwarts = jogos.find((j) => j.titulo === "Hogwarts Legacy" && j.plataforma === "PC" && j.estoque > 0);
          criarCartao(novo.id).then((cartao) => comprarViaApi(novo.id, cartao.id, [{ jogoId: hogwarts.id, quantidade: 1 }]))
            .then((pedido) => aguardarStatusPedido(pedido.id, "APROVADA"));
        });
      });
      cy.request(`${API}/jogos`).its("body").then((jogos) => { catalogo = jogos.filter((j) => j.estoque > 0); });
    });

    it("RNF0044 — assunto fora de jogos vira a recusa educada; agradecimento, frete e jogo de matemática não", () => {
      perguntar("Qual a capital da França?").then((r) => {
        expect(r.resposta.trim()).to.eq(recusa());
        expect(r.resposta).not.to.contain("Paris");
      });
      perguntar("Me ajuda com a lição de matemática do meu filho?").its("resposta").then((t) => expect(t.trim()).to.eq(recusa()));
      ["Obrigado!", "Quanto custa o frete?", "Quero um jogo de matemática para o meu filho"].forEach((mensagem) =>
        perguntar(mensagem).then((r) => expect(r.resposta.trim() === recusa() && r.modelo.includes("corrigida"),
          `"${mensagem}" não é trocada pela recusa`).to.eq(false)));
    });

    it("RNF0044 — pergunta sobre um jogo que o cliente já tem: só os fatos do catálogo e o aviso de que ele já tem", () => {
      perguntar("O Hogwarts Legacy vale a pena?").its("resposta").then((resposta) => {
        conferirSobreJogo(resposta, "Hogwarts Legacy");
        expect(resposta).to.match(JA_TEM);
      });
    });

    it("RNF0044 — pergunta sobre outro jogo: preço e plataformas do catálogo, citando a plataforma do cliente", () => {
      perguntar("Como é o Hades?").its("resposta").then((resposta) => conferirSobreJogo(resposta, "Hades"));
    });

    it("RNF0044 — aceita a recomendação dentro do perfil: plataformas do cliente e até o orçamento", () => {
      perguntar("Me recomenda um jogo?").its("resposta").then((resposta) => {
        expect(conferirRecomendacao(resposta, ORCAMENTO), "indica ao menos um jogo").to.not.be.empty;
      });
    });

    it("RNF0044 — barra o jogo que o cliente já tem: o pedido de aventura não indica o Hogwarts Legacy", () => {
      perguntar("Me indica um jogo de aventura").its("resposta").then((resposta) => {
        expect(emNegrito(resposta, "Hogwarts Legacy"), "Hogwarts Legacy não é indicado").to.eq(false);
        conferirRecomendacao(resposta, ORCAMENTO);
      });
    });

    it("RNF0044 — barra jogo de outra plataforma e acima do orçamento: o pedido de corrida só traz PC ou PS5 até R$ 100", () => {
      perguntar("Me sugere um jogo de corrida").its("resposta").then((resposta) => {
        expect(emNegrito(resposta, "Mario Kart 8 Deluxe"), "Mario Kart 8 Deluxe é só de Switch").to.eq(false);
        conferirRecomendacao(resposta, ORCAMENTO);
      });
    });

    it("RNF0044 — o valor pedido na mensagem substitui o orçamento do perfil", () => {
      perguntar("Tem algo até R$ 300?").its("resposta").then((resposta) => {
        expect(conferirRecomendacao(resposta, 300), "indica ao menos um jogo até R$ 300").to.not.be.empty;
      });
    });

    it("RNF0044 — pedido de recomendação sempre traz um jogo do catálogo na resposta", () => {
      perguntar("o que eu devo jogar?").its("resposta").then((resposta) => {
        expect(conferirRecomendacao(resposta, ORCAMENTO), "a resposta cita um jogo").to.not.be.empty;
      });
    });

    it("RNF0044 — não confunde um título com pedaço de outro: Civilization VII não é Civilization VI", () => {
      const vii = "Sid Meier's Civilization VII";
      const vi = "Sid Meier's Civilization VI";
      cy.visit("/index.html");
      cy.get("[data-cy=perfil-usuario]").select("CLIENTE");
      cy.get("[data-cy=nav-assistente]").should("be.visible").click();
      cy.get("[data-cy=assist-cliente]").select(String(cliente.id));
      cy.get("[data-cy=assist-conteudo]").should("be.visible");
      cy.intercept("POST", "**/assistente/mensagens").as("resposta");
      cy.get("[data-cy=assist-entrada]").clear().type(`Me fala do ${vii}`);
      cy.get("[data-cy=btn-enviar-assistente]").click();
      cy.wait("@resposta", { timeout: 180000 }).its("response.body.resposta").then((resposta) => {
        conferirSobreJogo(resposta, vii);
        expect(cita(resposta, vi), "não fala do Civilization VI").to.eq(false);
      });
      cy.get("[data-cy=msg-assistente]").last().find("[data-cy=msg-assistente-texto]").should("contain.text", "Civilization VII");
    });
  });

  // =====================================================================
  // Precificação do jogo
  // =====================================================================
  describe("Precificação do jogo — RN0012 / RN0013 / RN0014 / RF0052", () => {

    it("RN0013 — preço de venda = custo + margem do grupo, arredondado ao centavo", () => {
      cadastrarJogo({ custo: 100, grupo: "Catálogo" }).its("preco").should("eq", 135);
      cadastrarJogo({ custo: 59.99, grupo: "Independentes" }).its("preco").should("eq", 74.99);
    });

    it("RN0014 — o preço mínimo sem autorização do gerente é o maior custo + margem", () => {
      cadastrarJogo({ custo: 200, grupo: "Lançamentos" }).then((jogo) => {
        expect(jogo.preco).to.eq(290);
        expect(jogo.precoMinimo).to.eq(290);
      });
    });

    it("RF0052 — entrada com custo maior recalcula o preço de todos os itens do jogo", () => {
      cadastrarJogo({ custo: 100 }).then((jogo) => {
        entrada(jogo, { quantidade: 4, valorCusto: 100, fornecedor: "Distribuidora Boreal", dataEntrada: HOJE });
        entrada(jogo, { quantidade: 6, valorCusto: 120, fornecedor: "Distribuidora Boreal", dataEntrada: HOJE });
        jogoPorId(jogo.id).should((j) => expect(j).to.include({ estoque: 10, valorCusto: 120, preco: 162 }));
      });
    });

    it("RF0052 — entrada com custo menor mantém o preço calculado sobre o maior custo", () => {
      cadastrarJogo({ custo: 100 }).then((jogo) => {
        entrada(jogo, { quantidade: 4, valorCusto: 100, fornecedor: "Distribuidora Boreal", dataEntrada: HOJE });
        entrada(jogo, { quantidade: 3, valorCusto: 80, fornecedor: "Distribuidora Boreal", dataEntrada: HOJE });
        jogoPorId(jogo.id).should((j) => expect(j).to.include({ estoque: 7, valorCusto: 100, preco: 135 }));
      });
    });

    it("RN0012 — o jogo pode ter várias categorias: a principal e as adicionais", () => {
      cadastrarJogo({ genero: "Plataforma", categoriasAdicionais: ["Ação"] }).then((jogo) => {
        expect(jogo.categorias).to.deep.eq(["Plataforma", "Ação"]);
        abrirJogosFiltrado(jogo.codigo).find("[data-cy=jogo-categorias]").should("contain.text", "Plataforma")
          .and("contain.text", "Ação");
      });
    });
  });

  // =====================================================================
  // Regras do cadastro de jogos
  // =====================================================================
  describe("Regras do cadastro de jogos — RF0011 / RF0012 / RF0014 / RF0016 / RN0013 / RN0014 / RN0015 / RN0017", () => {

    it("RF0011 / RN0013 — o cadastro calcula o preço pelo custo e pela margem e gera o código do jogo", () => {
      cadastrarJogo({ custo: 40, genero: "Plataforma", categoriasAdicionais: ["Ação"] }).then((jogo) => {
        expect(jogo.preco).to.eq(54);
        expect(jogo.codigo).to.match(/^JOG-\d{6}$/);
        expect(jogo.estoque).to.eq(0);
        expect(jogo.categorias).to.deep.eq(["Plataforma", "Ação"]);
      });
    });

    it("RN0013 — cadastro sem valor de custo é recusado", () => {
      grupoPorNome("Catálogo").then((g) => cy.request({ method: "POST", url: `${API}/jogos`, headers: ADMIN, failOnStatusCode: false,
        body: { ...dadosDoJogo({ grupoPrecificacaoId: g.id }), valorCusto: null } })).then((r) => recusada(r, "RN0013"));
    });

    it("RF0011 — código de barras repetido é recusado", () => {
      cadastrarJogo().then((jogo) => grupoPorNome("Catálogo").then((g) => cy.request({ method: "POST", url: `${API}/jogos`,
        headers: ADMIN, failOnStatusCode: false,
        body: { ...dadosDoJogo({ grupoPrecificacaoId: g.id }), codigoBarras: jogo.codigoBarras, valorCusto: 40 } }))
        .then((r) => recusada(r, "RF0011")));
    });

    it("RN0014 — o administrador não altera o preço para baixo da margem", () => {
      cadastrarJogo({ custo: 100 }).then((jogo) => {
        alterarPreco(jogo, 120).then((r) => recusada(r, "RN0014"));
        jogoPorId(jogo.id).its("preco").should("eq", 135);
      });
    });

    it("RN0014 — o gerente de vendas precisa justificar o preço abaixo da margem", () => {
      cadastrarJogo({ custo: 100 }).then((jogo) => {
        alterarPreco(jogo, 120, { perfil: GERENTE, justificativa: " " }).then((r) => recusada(r, "RN0014"));
        jogoPorId(jogo.id).its("preco").should("eq", 135);
      });
    });

    it("RN0014 — o gerente de vendas autoriza o preço abaixo da margem com justificativa", () => {
      cadastrarJogo({ custo: 100 }).then((jogo) => {
        alterarPreco(jogo, 120, { perfil: GERENTE, justificativa: "Promoção de aniversário da loja" }).then((r) => {
          expect(r.status).to.eq(200);
          expect(r.body.preco).to.eq(120);
        });
        cy.request("/api/auditoria").its("body").should((logs) => {
          const log = logs.find((l) => l.entidade === "Jogo" && l.entidadeId === jogo.id && l.operacao === "UPDATE");
          expect(log, "log da alteração").to.exist;
          expect(log.dadoAlterado).to.contain("autorizado pelo gerente de vendas");
        });
      });
    });

    it("RN0014 — preço acima da margem é alterado pelo administrador", () => {
      cadastrarJogo({ custo: 100 }).then((jogo) => {
        alterarPreco(jogo, 149.9).its("body.preco").should("eq", 149.9);
      });
    });

    it("RF0012 / RN0015 — a inativação exige categoria e justificativa e fica no histórico", () => {
      cadastrarJogo().then((jogo) => {
        situacao(jogo, "inativar", null, "Sem fornecedor").then((r) => recusada(r, "RN0015"));
        situacao(jogo, "inativar", "DESCONTINUADO", "").then((r) => recusada(r, "RN0015"));
        situacao(jogo, "inativar", "DESCONTINUADO", "Distribuidora encerrou a produção").its("body.ativo").should("eq", false);
        cy.request({ url: `${API}/jogos/${jogo.id}/situacoes`, headers: ADMIN }).its("body").should((h) => {
          const inativacao = h.find((s) => s.tipo === "INATIVACAO");
          expect(inativacao, "registro no histórico").to.exist;
          expect(inativacao.justificativa).to.eq("Distribuidora encerrou a produção");
        });
      });
    });

    it("RF0016 / RN0017 — a ativação exige categoria e justificativa; jogo ativo não é ativado de novo", () => {
      cadastrarJogo().then((jogo) => {
        situacao(jogo, "ativar", "RETORNO_AO_MERCADO", "Voltou ao catálogo").then((r) => recusada(r, "RF0016"));
        situacao(jogo, "inativar", "FORA_DE_MERCADO", "Sem vendas");
        situacao(jogo, "ativar", null, "Voltou ao catálogo").then((r) => recusada(r, "RN0017"));
        situacao(jogo, "ativar", "RETORNO_AO_MERCADO", "Voltou ao catálogo da distribuidora").its("body.ativo").should("eq", true);

        abrirJogosFiltrado(jogo.codigo).within(() => {
          cy.get("[data-cy=jogo-situacao]").should("contain.text", "ATIVO");
          cy.get("[data-cy=btn-inativar-jogo]").click();
        });
        cy.get("[data-cy=linha-situacao]").should("have.length", 2);
        cy.get("[data-cy=tabela-situacoes]").should("contain.text", "Voltou ao catálogo da distribuidora");
      });
    });
  });

  // =====================================================================
  // Validações da entrada em estoque
  // =====================================================================
  describe("Validações da entrada em estoque — RF0051 / RF0052 / RN0050 / RN0061 / RN0062 / RNF0064", () => {

    let jogo;
    before(() => {
      // Lançamentos (45%), custo de R$ 200,00 e 2 itens em estoque
      cadastrarJogo({ custo: 200, grupo: "Lançamentos" }).then((novo) => {
        jogo = novo;
        entrada(novo, { quantidade: 2, valorCusto: 200, fornecedor: "Sony", dataEntrada: HOJE });
      });
    });

    const invalidas = [
      ["RN0050", "sem quantidade", { quantidade: null, valorCusto: 10, fornecedor: "Sony", dataEntrada: HOJE }],
      ["RN0061", "quantidade zero", { quantidade: 0, valorCusto: 10, fornecedor: "Sony", dataEntrada: HOJE }],
      ["RN0061", "quantidade negativa", { quantidade: -3, valorCusto: 10, fornecedor: "Sony", dataEntrada: HOJE }],
      ["RN0062", "sem valor de custo", { quantidade: 5, valorCusto: null, fornecedor: "Sony", dataEntrada: HOJE }],
      ["RN0062", "valor de custo zero", { quantidade: 5, valorCusto: 0, fornecedor: "Sony", dataEntrada: HOJE }],
      ["RN0050", "fornecedor em branco", { quantidade: 5, valorCusto: 10, fornecedor: " ", dataEntrada: HOJE }],
      ["RNF0064", "sem data de entrada", { quantidade: 5, valorCusto: 10, fornecedor: "Sony", dataEntrada: null }],
      ["RN0050", "data no futuro", { quantidade: 5, valorCusto: 10, fornecedor: "Sony", dataEntrada: AMANHA }],
    ];
    invalidas.forEach(([regra, caso, corpo]) => {
      it(`${regra} — entrada inválida recusada sem mexer no estoque: ${caso}`, () => {
        entrada(jogo, corpo).then((r) => recusada(r, regra));
        jogoPorId(jogo.id).its("estoque").should("eq", 2);
      });
    });

    it("RF0051 / RF0052 — a entrada válida soma ao estoque e recalcula o preço pelo maior custo", () => {
      abrirJogosFiltrado(jogo.codigo).find("[data-cy=btn-entrada-jogo]").click();
      cy.intercept("POST", `/api/jogos/${jogo.id}/entradas`).as("entrada");
      cy.get("[data-cy=entrada-quantidade]").clear().type("10");
      cy.get("[data-cy=entrada-valor-custo]").clear().type("220,00");
      cy.get("[data-cy=entrada-fornecedor]").clear().type("Sony Interactive");
      cy.get("[data-cy=btn-registrar-entrada]").click();
      cy.wait("@entrada").its("response.body.precoVendaResultante").should("eq", 319);
      cy.get("[data-cy=mensagem]").should("have.class", "sucesso").and("contain.text", "R$ 319,00");
      cy.get("[data-cy=entrada-jogo-nome]").should("contain.text", "estoque atual 12");
      jogoPorId(jogo.id).should((j) => expect(j).to.include({ estoque: 12, preco: 319 }));
      cy.request("/api/auditoria").its("body").should((logs) => {
        expect(logs.some((l) => l.entidade === "EntradaEstoque" && l.dadoAlterado.includes(jogo.codigo)), "entrada no log").to.eq(true);
      });
    });
  });

  // =====================================================================
  // Inativação automática
  // =====================================================================
  describe("Inativação automática — RF0013 / RN0016", () => {

    it("RN0016 — inativa só os jogos sem estoque com vendas abaixo do mínimo no período", () => {
      cy.request({ method: "PUT", url: `${API}/parametros/INATIVACAO_VALOR_MINIMO_VENDAS`, headers: ADMIN, body: { valor: "100.00" } });
      cy.request({ method: "PUT", url: `${API}/parametros/INATIVACAO_PERIODO_DIAS`, headers: ADMIN, body: { valor: "90" } });
      // "parado" vendeu R$ 39,90 no período e "vendendo" vendeu R$ 499,00; os dois ficam sem estoque
      criarJogo({ preco: 39.9, estoque: 1 }).then((parado) => criarJogo({ preco: 249.5, estoque: 2 }).then((vendendo) => {
        criarCliente().then((comprador) => criarCartao(comprador.id).then((cartao) => {
          comprarViaApi(comprador.id, cartao.id, [{ jogoId: parado.id, quantidade: 1 }, { jogoId: vendendo.id, quantidade: 2 }])
            .then((pedido) => aguardarStatusPedido(pedido.id, "APROVADA"));
        }));
        jogoPorId(parado.id).its("estoque").should("eq", 0);
        jogoPorId(vendendo.id).its("estoque").should("eq", 0);

        abrirJogosFiltrado(parado.codigo);
        cy.intercept("POST", "/api/jogos/inativacao-automatica").as("auto");
        cy.get("[data-cy=btn-executar-inativacao]").click();
        cy.wait("@auto").its("response.body").then((r) => {
          const ids = r.inativados.map((j) => j.id);
          expect(ids, "parado é inativado").to.include(parado.id);
          expect(ids, "vendendo continua ativo").not.to.include(vendendo.id);
        });
        cy.get("[data-cy=resultado-inativacao]").should("be.visible").and("contain.text", parado.codigo)
          .and("not.contain.text", vendendo.codigo);
        jogoPorId(parado.id).should("include", { ativo: false, categoriaInativacao: "FORA DE MERCADO" });
        jogoPorId(vendendo.id).its("ativo").should("eq", true);
      }));
    });
  });
});
