// Modo apresentação: deixa os testes mais lentos para que quem assiste acompanhe cada ação.
//
// A velocidade é controlada pela variável "lentidao" (em milissegundos de pausa após cada
// clique, digitação, seleção ou marcação). O padrão está em cypress.config.js.
//   Mais lento:   npx cypress run --env lentidao=1000
//   Mais rápido:  npx cypress run --env lentidao=0        (sem pausas, como em integração contínua)

const lentidao = Number(Cypress.env("lentidao")) || 0;

if (lentidao > 0) {
  const pausar = (resultado) =>
    new Cypress.Promise((resolver) => setTimeout(() => resolver(resultado), lentidao));

  // cliques, seleções e marcações: pausa depois de executar a ação
  ["click", "select", "check", "uncheck", "clear"].forEach((comando) => {
    Cypress.Commands.overwrite(comando, (original, assunto, ...args) => original(assunto, ...args).then(pausar));
  });

  // digitação: mais devagar (ms entre as teclas) e com pausa ao terminar
  const atrasoPorTecla = Math.max(20, Math.round(lentidao / 10));
  Cypress.Commands.overwrite("type", (original, assunto, texto, opcoes = {}) =>
    original(assunto, texto, { delay: atrasoPorTecla, ...opcoes }).then(pausar));
}

// Prints da execução: com "--env prints=1", no fim de cada cenário (bloco describe com testes) o Cypress
// fotografa a própria janela, com os testes do cenário e a tela do sistema como o último teste deixou.
// Se o último teste só usa a API (sem tela), fica o print do último teste do cenário que abriu uma tela;
// num cenário só de API, o print mostra a janela do Cypress com os comandos e as verificações.
// As imagens ficam em cypress/screenshots/<suíte>/ e são as usadas na apresentação.
if (Cypress.env("prints")) {
  let ordem = 0;
  const nomes = new WeakMap();
  const nomeDoPrint = (suite) => {
    if (!nomes.has(suite)) {
      const titulos = [];
      for (let s = suite; s && s.title; s = s.parent) titulos.unshift(s.title);
      ordem += 1;
      nomes.set(suite, `${String(ordem).padStart(2, "0")} - ${titulos.join(" -- ")}`.replace(/[\\/:*?"<>|]/g, "_").slice(0, 150));
    }
    return nomes.get(suite);
  };
  const fotografados = new WeakSet();
  const fotografarSeTemTela = (suite, mesmoSemTela = false) => {
    cy.location("href", { log: false }).then((endereco) => {
      const semTela = !endereco || endereco === "about:blank";
      if (semTela && !(mesmoSemTela && !fotografados.has(suite))) return;
      fotografados.add(suite);
      cy.wait(400, { log: false });
      cy.screenshot(nomeDoPrint(suite), { capture: "runner", overwrite: true, log: false });
    });
  };
  // depois de cada teste com tela: o print provisório do cenário
  afterEach(function () {
    const suite = this.currentTest && this.currentTest.parent;
    if (suite && suite.tests.length) fotografarSeTemTela(suite);
  });
  const envolver = (original) => function (titulo, fn) {
    if (typeof fn !== "function") return original.apply(this, arguments);
    return original(titulo, function () {
      const retorno = fn.apply(this, arguments);
      const suite = this;
      // no fim do cenário, com os testes dele já aprovados no painel, o print definitivo (se houver tela)
      if (suite.tests.length) after(() => fotografarSeTemTela(suite, true));
      return retorno;
    });
  };
  const describeOriginal = window.describe;
  window.describe = Object.assign(envolver(describeOriginal), { only: envolver(describeOriginal.only), skip: describeOriginal.skip });
  window.context = window.describe;
}
