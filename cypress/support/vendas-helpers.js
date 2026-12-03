// Helpers compartilhados pelas suítes de vendas. As pré-condições (cliente,
// endereço, cartões, jogos com estoque e cupons) são criadas pelas funcionalidades
// já implementadas, via API; as ações e verificações do fluxo são feitas pela interface.

const { gerarCpfValido, formatarCpf } = require("./cpf-generator");

const API = "/api";
// Ações da gestão de vendas (despacho, entrega, trocas, cupons, parâmetros, estoque e cadastro de jogo)
// são do perfil administrador: a API recusa sem este cabeçalho.
const ADMIN = { "X-Perfil": "ADMINISTRADOR" };
const PRAZO_PADRAO = "1800";
const CARTAO_VISA = { numero: "4111111111111111", nomeImpresso: "CLIENTE TESTE", bandeira: "VISA", codigoSeguranca: "123" };
const CARTAO_MASTER = { numero: "5555555555554444", nomeImpresso: "CLIENTE TESTE", bandeira: "MASTERCARD", codigoSeguranca: "321" };
const CARTAO_RECUSADO = { numero: "4000000000000000", nomeImpresso: "CLIENTE TESTE", bandeira: "VISA", codigoSeguranca: "999" };

let sequencia = 0;
function unico() {
  sequencia += 1;
  return `${Date.now()}${sequencia}`;
}

// --------------------- pré-condições via API ---------------------
/** Cliente com o endereço "Residencial" (AMBOS, em SP) criado no cadastro. */
function criarCliente(nome = `Comprador ${unico()}`) {
  const cpf = gerarCpfValido();
  return cy.request("POST", `${API}/clientes`, {
    genero: "FEMININO", nome, dataNascimento: "1992-03-15", cpf: formatarCpf(cpf),
    telefoneTipo: "Celular", telefoneDdd: "11", telefoneNumero: "988887777",
    email: `comprador.${cpf}@example.com`, senha: "Senha@Forte1", confirmacaoSenha: "Senha@Forte1",
    enderecoTipoResidencia: "Casa", enderecoTipoLogradouro: "Rua", enderecoLogradouro: "Rua das Flores",
    enderecoNumero: "100", enderecoBairro: "Centro", enderecoCep: "01310100", enderecoCidade: "São Paulo",
    enderecoEstado: "SP", pais: "Brasil",
  }).its("body");
}

function criarCartao(clienteId, cartao = CARTAO_VISA) {
  return cy.request("POST", `${API}/clientes/${clienteId}/cartoes`, { ...cartao, preferencial: false }).its("body");
}

// EAN-13 único por execução (RF0011: o código de barras não se repete entre jogos)
let sequenciaEan = 0;
function eanUnico() {
  const base = ("2" + String(Date.now()).slice(-8) + String(sequenciaEan++ % 1000).padStart(3, "0")).slice(0, 12);
  const soma = [...base].reduce((t, d, i) => t + Number(d) * (i % 2 ? 3 : 1), 0);
  return base + ((10 - (soma % 10)) % 10);
}

/** Dados completos do jogo (RN0011) para o cadastro pela API. */
function dadosDoJogo({ titulo = `Jogo [${unico()}]`, plataforma = "PlayStation 5", genero = "Ação", pesoKg = 0.5,
  grupoPrecificacaoId, categoriasAdicionais = [] } = {}) {
  return {
    titulo, plataforma, genero, categoriasAdicionais, desenvolvedora: "Estúdio Teste", distribuidora: "Distribuidora Teste",
    classificacaoIndicativa: "12", ano: 2024, edicao: "Standard", codigoProduto: `PPSA-${unico()}`, quantidadeMidias: 1,
    sinopse: "Jogo criado pelos testes automatizados.", alturaCm: 17, larguraCm: 13.5, profundidadeCm: 1.4, pesoKg,
    codigoBarras: eanUnico(), grupoPrecificacaoId,
  };
}

/**
 * Pré-condição dos cenários de venda: jogo ativo com preço e estoque definidos. O cadastro (RF0011) forma o
 * preço pelo custo e pelo grupo Catálogo (RN0013); o custo é escolhido para que o preço pedido fique dentro
 * da margem, e o administrador o fixa na alteração (RF0014). O estoque vem do ajuste do administrador.
 * Padrão: edição física de R$ 50,00 e 0,5 kg (2 unidades + frete SP = R$ 115,00). O gênero é a categoria.
 */
function criarJogo({ preco = 50, estoque = 10, pesoKg = 0.5, genero = "Ação" } = {}) {
  return cy.request(`${API}/grupos-precificacao`).its("body").then((grupos) => {
    const grupo = grupos.find((g) => g.nome === "Catálogo") || grupos[0];
    const valorCusto = Math.floor((preco / (1 + Number(grupo.margemLucro) / 100)) * 100) / 100;
    const dados = dadosDoJogo({ genero, pesoKg, grupoPrecificacaoId: grupo.id });
    return cy.request({ method: "POST", url: `${API}/jogos`, headers: ADMIN, body: { ...dados, valorCusto } }).its("body")
      .then((jogo) => {
        cy.request({ method: "PUT", url: `${API}/jogos/${jogo.id}`, headers: ADMIN, body: { ...dados, preco } });
        if (estoque) ajustarEstoqueViaApi(jogo.id, estoque);
        return cy.request({ url: `${API}/jogos/${jogo.id}`, headers: ADMIN }).its("body");
      });
  });
}

function criarCupomTroca(clienteId, valor) {
  return cy.request({ method: "POST", url: `${API}/cupons`, headers: ADMIN,
    body: { codigo: `TROCA-T${unico()}`, tipo: "TROCA", valor, clienteId } }).its("body");
}

function definirPrazoCarrinho(segundos) {
  cy.request({ method: "PUT", url: `${API}/parametros/PRAZO_BLOQUEIO_CARRINHO_SEGUNDOS`, headers: ADMIN, body: { valor: String(segundos) } });
}

function ajustarEstoqueViaApi(jogoId, estoque) {
  cy.request({ method: "PATCH", url: `${API}/jogos/${jogoId}/estoque`, headers: ADMIN, body: { estoque } });
}

/**
 * Compra via API (pré-condição dos cenários pós-venda): carrinho → finalização com o
 * endereço residencial do cadastro e um cartão cadastrado pagando o total.
 */
function comprarViaApi(clienteId, cartaoId, itens) {
  itens.forEach(({ jogoId, quantidade }) =>
    cy.request("POST", `${API}/clientes/${clienteId}/carrinho/itens`, { jogoId, quantidade }));
  return cy.request(`${API}/clientes/${clienteId}/enderecos`).its("body").then((enderecos) => {
    const endereco = enderecos.find((e) => e.tipo !== "COBRANCA");
    return cy.request(`${API}/clientes/${clienteId}/carrinho`).its("body").then((carrinho) =>
      cy.request("POST", `${API}/clientes/${clienteId}/carrinho/frete`, { estado: endereco.estado }).its("body")
        .then((frete) => cy.request("POST", `${API}/clientes/${clienteId}/pedidos`, {
          enderecoId: endereco.id, cupons: [],
          cartoes: [{ cartaoId, valor: Number(carrinho.subtotal) + Number(frete.valorFrete) }],
        }).its("body")));
  });
}

/** Espera o sistema validar o pagamento automaticamente e o pedido chegar ao status informado. */
function aguardarStatusPedido(pedidoId, status, tentativas = 40) {
  return cy.request(`${API}/pedidos/${pedidoId}`).its("body").then((pedido) => {
    if (pedido.status === status) return pedido;
    if (tentativas <= 0) throw new Error(`O pedido ${pedido.codigo} não chegou a ${status} (está ${pedido.status}).`);
    cy.wait(500);
    return aguardarStatusPedido(pedidoId, status, tentativas - 1);
  });
}

/** Leva um pedido recém-finalizado até ENTREGUE (aprovação automática + ações do administrador via API). */
function levarAteEntregue(pedidoId) {
  aguardarStatusPedido(pedidoId, "APROVADA");
  cy.request({ method: "PATCH", url: `${API}/pedidos/${pedidoId}/despachar`, headers: ADMIN });
  return cy.request({ method: "PATCH", url: `${API}/pedidos/${pedidoId}/confirmar-entrega`, headers: ADMIN }).its("body");
}

function comprarEntregueViaApi(clienteId, cartaoId, itens) {
  return comprarViaApi(clienteId, cartaoId, itens).then((pedido) => levarAteEntregue(pedido.id));
}

function solicitarTrocaViaApi(clienteId, pedidoId, { compraInteira = false, itens = [] } = {}) {
  return cy.request("POST", `${API}/clientes/${clienteId}/pedidos/${pedidoId}/trocas`, { compraInteira, itens }).its("body");
}

/** Ciclo completo da troca via API até TROCADO; devolve a troca com o cupom gerado. */
function concluirTrocaViaApi(trocaId, retornarEstoque = true) {
  cy.request({ method: "PATCH", url: `${API}/trocas/${trocaId}/autorizar`, headers: ADMIN });
  return cy.request({ method: "PATCH", url: `${API}/trocas/${trocaId}/confirmar-recebimento`, headers: ADMIN, body: { retornarEstoque } })
    .its("body");
}

// --------------------- ações pela interface ---------------------
function abrirLoja(clienteId) {
  cy.visit("/index.html");
  cy.get("[data-cy=nav-loja]").click();
  cy.get(`[data-cy=loja-cliente] option[value="${clienteId}"]`).should("exist");
  cy.get("[data-cy=loja-cliente]").select(String(clienteId));
  cy.get("[data-cy=loja-conteudo]").should("be.visible");
  catalogoPronto();
}

function linhaJogo(titulo) {
  return cy.contains("[data-cy=linha-jogo]", titulo);
}

/**
 * RF0032 — a quantidade é definida no momento da adição. Depois da adição a tela
 * recarrega o catálogo; o helper espera essa recarga para que a próxima ação não
 * interaja com uma linha que está sendo substituída.
 */
function adicionarAoCarrinho(titulo, quantidade) {
  catalogoPronto();
  linhaJogo(titulo).find("[data-cy=qtd-jogo]").clear().type(String(quantidade));
  cy.intercept("GET", "/api/jogos*").as("catalogo");
  linhaJogo(titulo).find("[data-cy=btn-adicionar-carrinho]").click();
  cy.wait("@catalogo");
  catalogoPronto();
}

/** Espera o catálogo terminar de ser redesenhado (a tabela marca data-pronto="true"). */
function catalogoPronto() {
  cy.get("[data-cy=tbody-catalogo]").should("have.attr", "data-pronto", "true");
}

function linhaCarrinho(titulo) {
  return cy.contains("[data-cy=linha-carrinho]", titulo);
}

/** RF0033 — inicia a compra a partir do carrinho. */
function abrirCheckout() {
  cy.get("[data-cy=btn-comprar]").should("not.be.disabled").click();
  cy.get("[data-cy=checkout]").should("be.visible");
  cy.get("[data-cy=checkout-frete]").should("not.have.text", "—");
}

function pagarComPrimeiroCartaoCadastrado() {
  cy.get("[data-cy=pagto-cartao-check]").first().check();
}

function preencherNovoEndereco({ apelido = "Casa da Praia", estado = "BA" } = {}) {
  cy.get("[data-cy=checkout-endereco]").select("novo");
  cy.get("[data-cy=novo-end-apelido]").type(apelido);
  cy.get("[data-cy=novo-end-tipo-residencia]").select("Casa");
  cy.get("[data-cy=novo-end-tipo-logradouro]").select("Avenida");
  cy.get("[data-cy=novo-end-logradouro]").type("Oceânica");
  cy.get("[data-cy=novo-end-numero]").type("500");
  cy.get("[data-cy=novo-end-bairro]").type("Barra");
  cy.get("[data-cy=novo-end-cep]").type("40140130");
  cy.get("[data-cy=novo-end-cidade]").type("Salvador");
  cy.get("[data-cy=novo-end-estado]").type(estado);
  cy.get("[data-cy=novo-end-pais]").type("Brasil");
}

function preencherNovoCartao(cartao) {
  cy.get("[data-cy=pagto-novo-check]").check();
  if (cartao.numero) cy.get("[data-cy=pagto-novo-numero]").type(cartao.numero);
  if (cartao.nomeImpresso) cy.get("[data-cy=pagto-novo-nome]").type(cartao.nomeImpresso);
  if (cartao.bandeira) cy.get("[data-cy=pagto-novo-bandeira]").select(cartao.bandeira);
  if (cartao.codigoSeguranca) cy.get("[data-cy=pagto-novo-cvv]").type(cartao.codigoSeguranca);
}

function aplicarCupomPorCodigo(codigo) {
  cy.get("[data-cy=checkout-cupom-codigo]").clear().type(codigo);
  cy.get("[data-cy=btn-aplicar-cupom]").click();
}

function usarCupomDeTroca(codigo) {
  cy.contains("[data-cy=btn-usar-cupom-troca]", codigo).click();
  cy.contains("[data-cy=linha-cupom]", codigo).should("exist");
}

/** RF0038 — clica em "Finalizar compra" e devolve o código do pedido exibido na mensagem de sucesso. */
function finalizarCompra() {
  cy.get("[data-cy=btn-finalizar-compra]").click();
  return cy.get("[data-cy=mensagem]")
    .should("contain.text", "finalizada com sucesso")
    .invoke("text")
    .then((texto) => texto.match(/PED-\d{4}-[0-9A-F]{8}/)[0]);
}

/** Compra completa pela interface usando o endereço e o cartão já cadastrados. */
function comprarViaInterface(clienteId, titulo, quantidade) {
  abrirLoja(clienteId);
  adicionarAoCarrinho(titulo, quantidade);
  linhaCarrinho(titulo).should("exist");
  abrirCheckout();
  pagarComPrimeiroCartaoCadastrado();
  return finalizarCompra();
}

/** A gestão de vendas só aparece no perfil administrador. */
function abrirGestaoVendas() {
  cy.get("[data-cy=perfil-usuario]").select("ADMINISTRADOR");
  cy.get("[data-cy=nav-vendas]").click();
  cy.get("[data-cy=tabela-pedidos]").should("be.visible");
}

function linhaPedido(codigo) {
  return cy.get(`[data-cy=linha-pedido][data-codigo="${codigo}"]`);
}

function executarAcaoNoPedido(codigo, acao, statusEsperado) {
  linhaPedido(codigo).find(`[data-cy=${acao}]`).click();
  linhaPedido(codigo).find("[data-cy=status-pedido]").should("have.text", statusEsperado);
}

function linhaEstoque(titulo) {
  return cy.contains("[data-cy=linha-estoque]", titulo);
}

// A tela se atualiza sozinha enquanto a compra aguarda a validação automática do pagamento.
const ESPERA_VALIDACAO = { timeout: 20000 };

function linhaMinhaCompra(codigo) {
  return cy.get(`[data-cy=linha-minha-compra][data-codigo="${codigo}"]`, ESPERA_VALIDACAO);
}

function statusDaMinhaCompra(codigo) {
  return linhaMinhaCompra(codigo).find("[data-cy=status-pedido]", ESPERA_VALIDACAO);
}

function statusDoPedido(codigo) {
  return cy.get(`[data-cy=linha-pedido][data-codigo="${codigo}"]`, ESPERA_VALIDACAO)
    .find("[data-cy=status-pedido]", ESPERA_VALIDACAO);
}

function linhaMinhaTroca(codigo) {
  return cy.get(`[data-cy=linha-minha-troca][data-codigo="${codigo}"]`);
}

function linhaTroca(codigo) {
  return cy.get(`[data-cy=linha-troca][data-codigo="${codigo}"]`);
}

/** RF0042 — lista os pedidos de troca na gestão de vendas, filtrando pelo status. */
function filtrarTrocas(status = "") {
  cy.get("[data-cy=filtro-status-troca]").select(status);
  cy.get("[data-cy=btn-filtrar-trocas]").click();
}

function abrirConsultaDoCliente(nome) {
  cy.get("[data-cy=nav-consulta]").click();
  cy.get("[data-cy=filtro-nome]").clear().type(nome);
  cy.get("[data-cy=btn-filtrar]").click();
  cy.contains("[data-cy=linha-cliente]", nome).should("exist");
}

module.exports = {
  API, ADMIN, PRAZO_PADRAO, CARTAO_VISA, CARTAO_MASTER, CARTAO_RECUSADO, unico,
  criarCliente, criarCartao, criarJogo, dadosDoJogo, eanUnico, criarCupomTroca, definirPrazoCarrinho, ajustarEstoqueViaApi,
  comprarViaApi, aguardarStatusPedido, levarAteEntregue, comprarEntregueViaApi, solicitarTrocaViaApi, concluirTrocaViaApi,
  ESPERA_VALIDACAO, linhaMinhaCompra, statusDaMinhaCompra, statusDoPedido, linhaMinhaTroca, linhaTroca, filtrarTrocas,
  abrirLoja, linhaJogo, adicionarAoCarrinho, linhaCarrinho, abrirCheckout, pagarComPrimeiroCartaoCadastrado,
  preencherNovoEndereco, preencherNovoCartao, aplicarCupomPorCodigo, usarCupomDeTroca, finalizarCompra,
  comprarViaInterface, abrirGestaoVendas, linhaPedido, executarAcaoNoPedido, linhaEstoque, abrirConsultaDoCliente,
};
