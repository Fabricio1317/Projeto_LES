// Loja: catálogo, carrinho, finalização da compra, acompanhamento dos pedidos, trocas, cupons e notificações.

const loja = {
  clienteId: null,
  carrinho: null,
  enderecos: [],
  cartoes: [],
  cupons: [],
  frete: null,
  timerCarrinho: null,
  timerPedidos: null,
  pedidos: [],
  trocas: [],
  pedidoTroca: null,
  catalogo: new Map(),
};

function el(id) {
  return document.getElementById(id);
}

function descreverPrazo(segundos) {
  if (segundos < 60) return `${segundos} segundo(s)`;
  const min = Math.floor(segundos / 60);
  const seg = segundos % 60;
  return seg ? `${min} min ${seg} s` : `${min} minuto(s)`;
}

function lerValor(texto) {
  const n = Number(String(texto || "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

// --------------------- clientes da loja ---------------------
document.querySelector('[data-tab="tab-loja"]').addEventListener("click", carregarClientesLoja);

async function carregarClientesLoja() {
  try {
    const clientes = await ClienteApi.consultar({ status: "ATIVO" });
    const select = el("loja-cliente");
    const atual = select.value;
    select.innerHTML = '<option value="">Selecione o cliente</option>' +
      clientes.map((c) => `<option value="${c.id}">${escaparHtml(c.nome)} (${escaparHtml(c.codigoCliente)})</option>`).join("");
    select.value = clientes.some((c) => String(c.id) === atual) ? atual : "";
    if (select.value) await carregarLoja();
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
}

el("loja-cliente").addEventListener("change", (ev) => {
  limparMensagem();
  loja.clienteId = ev.target.value || null;
  carregarLoja();
});

async function carregarLoja() {
  clearTimeout(loja.timerCarrinho);
  clearTimeout(loja.timerPedidos);
  el("checkout").hidden = true;
  loja.clienteId = el("loja-cliente").value || null;
  el("loja-conteudo").hidden = !loja.clienteId;
  if (!loja.clienteId) return;
  await carregarCarrinho();
  // os recomendados esperam o catálogo para mostrar só jogos que estão à venda na Loja
  await Promise.all([carregarCatalogo().then(carregarRecomendados), carregarAreaDoCliente()]);
}

// --------------------- catálogo ---------------------
async function carregarCatalogo() {
  const tbody = el("tbody-catalogo");
  // data-pronto indica que a tabela terminou de ser redesenhada (usado pelos testes automatizados)
  tbody.dataset.pronto = "false";
  try {
    const jogos = await JogoApi.catalogo(loja.clienteId);
    const noCarrinho = {};
    (loja.carrinho ? loja.carrinho.itens : []).forEach((i) => { noCarrinho[i.jogoId] = i.quantidade; });
    tbody.innerHTML = "";
    loja.catalogo = new Map(jogos.map((j) => [j.id, j]));
    jogos.forEach((j) => {
      const disponivel = Math.max(0, j.disponivel - (noCarrinho[j.id] || 0));
      const tr = document.createElement("tr");
      tr.dataset.cy = "linha-jogo";
      tr.dataset.jogoId = j.id;
      tr.innerHTML = `
        <td><button type="button" class="link-jogo" data-cy="btn-detalhes-jogo" data-id="${j.id}" title="Ver detalhes do jogo">${escaparHtml(j.titulo)}</button></td>
        <td>${chipPlataforma(j.plataforma)}</td>
        <td>${escaparHtml(j.categorias.join(" · "))}</td>
        <td>${seloClassificacao(j.classificacaoIndicativa)}</td>
        <td class="preco">${formatarMoeda(j.preco)}</td>
        <td data-cy="disponivel-jogo">${disponivel}</td>
        <td><input type="number" min="1" value="1" class="input-qtd" data-cy="qtd-jogo"></td>
        <td class="acoes">${iconBtn({ icon: "carrinho", titulo: "Adicionar ao carrinho", dataCy: "btn-adicionar-carrinho", id: j.id })}</td>`;
      tbody.appendChild(tr);
    });
    preencherFiltrosDoCatalogo(jogos);
    aplicarBuscaNoCatalogo();
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  } finally {
    tbody.dataset.pronto = "true";
  }
}

// --------------------- busca e filtros do catálogo ---------------------
function normalizarBusca(texto) {
  return String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function preencherOpcoes(select, valores) {
  const atual = select.value;
  select.innerHTML = '<option value="">Todas</option>' +
    valores.map((v) => `<option value="${escaparHtml(v)}">${escaparHtml(v)}</option>`).join("");
  if (valores.includes(atual)) select.value = atual;
}

function preencherFiltrosDoCatalogo(jogos) {
  const ordenar = (lista) => [...new Set(lista)].sort((a, b) => a.localeCompare(b, "pt-BR"));
  preencherOpcoes(el("loja-filtro-categoria"), ordenar(jogos.flatMap((j) => j.categorias)));
  preencherOpcoes(el("loja-filtro-plataforma"), ordenar(jogos.map((j) => j.plataforma)));
}

// filtros combinados: o texto procura no título, na desenvolvedora e na distribuidora
function aplicarBuscaNoCatalogo() {
  const termo = normalizarBusca(el("loja-busca").value);
  const categoria = el("loja-filtro-categoria").value;
  const plataforma = el("loja-filtro-plataforma").value;
  let visiveis = 0;
  el("tbody-catalogo").querySelectorAll("tr[data-cy=linha-jogo]").forEach((tr) => {
    const j = loja.catalogo.get(Number(tr.dataset.jogoId));
    const texto = normalizarBusca(`${j.titulo} ${j.desenvolvedora || ""} ${j.distribuidora || ""}`);
    const mostra = (!termo || texto.includes(termo))
      && (!categoria || j.categorias.includes(categoria))
      && (!plataforma || j.plataforma === plataforma);
    tr.hidden = !mostra;
    if (mostra) visiveis++;
  });
  const total = loja.catalogo.size;
  el("form-busca-catalogo").querySelector("[data-cy=loja-total-catalogo]").textContent =
    visiveis === total ? `${total} jogos` : `${visiveis} de ${total} jogos`;
}

el("loja-busca").addEventListener("input", aplicarBuscaNoCatalogo);
el("loja-filtro-categoria").addEventListener("change", aplicarBuscaNoCatalogo);
el("loja-filtro-plataforma").addEventListener("change", aplicarBuscaNoCatalogo);
el("form-busca-catalogo").addEventListener("submit", (ev) => ev.preventDefault());
el("form-busca-catalogo").addEventListener("reset", () => setTimeout(aplicarBuscaNoCatalogo));

// --------------------- recomendados para você ---------------------
async function carregarRecomendados() {
  const caixa = el("loja-recomendados");
  const lista = el("lista-recomendados");
  lista.dataset.pronto = "false";
  try {
    const recomendados = (await AssistenteApi.recomendacoes(loja.clienteId, 8))
      .filter((r) => loja.catalogo.has(r.jogoId)).slice(0, 4);
    lista.innerHTML = recomendados.map((r) => `
      <article class="card-recomendado" data-cy="card-recomendado" data-jogo-id="${r.jogoId}">
        <div>${chipPlataforma(r.plataforma)} <span class="recomendado-genero">${escaparHtml(r.genero)}</span></div>
        <strong data-cy="recomendado-titulo">${escaparHtml(r.titulo)}</strong>
        <span class="recomendado-motivo" data-cy="recomendado-motivo">${escaparHtml((r.motivos || [])[0] || "")}</span>
        <div class="recomendado-rodape">
          <span class="preco" data-cy="recomendado-preco">${formatarMoeda(r.preco)}</span>
          <button type="button" class="btn-secondary btn-sm" data-cy="btn-recomendado-detalhes" data-id="${r.jogoId}">Ver detalhes</button>
        </div>
      </article>`).join("");
    caixa.hidden = recomendados.length === 0;
  } catch (erro) {
    caixa.hidden = true;
  } finally {
    lista.dataset.pronto = "true";
  }
}

el("lista-recomendados").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button[data-cy=btn-recomendado-detalhes]");
  if (btn) abrirDetalhesDoJogo(Number(btn.dataset.id));
});

el("tbody-catalogo").addEventListener("click", async (ev) => {
  const detalhes = ev.target.closest("button[data-cy=btn-detalhes-jogo]");
  if (detalhes) {
    abrirDetalhesDoJogo(Number(detalhes.dataset.id));
    return;
  }
  const btn = ev.target.closest("button[data-cy=btn-adicionar-carrinho]");
  if (!btn) return;
  const quantidade = parseInt(btn.closest("tr").querySelector("[data-cy=qtd-jogo]").value, 10);
  await executarNoCarrinho(() => CarrinhoApi.adicionar(loja.clienteId, Number(btn.dataset.id), quantidade),
    "Jogo adicionado ao carrinho.");
});

// --------------------- detalhes do jogo (RN0011) ---------------------
function abrirDetalhesDoJogo(id) {
  const j = loja.catalogo.get(id);
  if (!j) return;
  const noCarrinho = (loja.carrinho ? loja.carrinho.itens : []).filter((i) => i.jogoId === id).reduce((t, i) => t + i.quantidade, 0);
  const disponivel = Math.max(0, j.disponivel - noCarrinho);
  const dimensoes = [j.alturaCm, j.larguraCm, j.profundidadeCm].every((v) => v != null)
    ? `${[j.alturaCm, j.larguraCm, j.profundidadeCm].map((v) => String(v).replace(".", ",")).join(" × ")} cm · ${String(j.pesoKg).replace(".", ",")} kg`
    : `${String(j.pesoKg).replace(".", ",")} kg`;
  el("detalhes-jogo-conteudo").innerHTML = `
    <div class="detalhe-capa">
      <span class="detalhe-capa-marca" aria-hidden="true"></span>
      <strong data-cy="detalhes-titulo">${escaparHtml(j.titulo)}</strong>
      <span>${escaparHtml(j.plataforma)} · ${escaparHtml(j.genero)}</span>
    </div>
    <div class="detalhe-info">
      <div>${chipPlataforma(j.plataforma)} ${seloClassificacao(j.classificacaoIndicativa)}</div>
      <p class="detalhe-preco" data-cy="detalhes-preco">${formatarMoeda(j.preco)}</p>
      <p><strong>Desenvolvedora:</strong> ${escaparHtml(j.desenvolvedora)} · <strong>Distribuidora:</strong> ${escaparHtml(j.distribuidora)} · <strong>Ano:</strong> ${j.ano}</p>
      <p><strong>Edição:</strong> ${escaparHtml(j.edicao || "—")} · <strong>Mídias:</strong> ${j.quantidadeMidias ?? "—"} · <strong>Código:</strong> ${escaparHtml(j.codigo || "—")}</p>
      <p data-cy="detalhes-categorias"><strong>Categorias:</strong> ${j.categorias.map(escaparHtml).join(" · ")}</p>
      <p><strong>Código de barras:</strong> ${escaparHtml(j.codigoBarras || "—")} · <strong>Caixa:</strong> ${dimensoes}</p>
      <p class="detalhe-sinopse" data-cy="detalhes-sinopse">${escaparHtml(j.sinopse || "")}</p>
      <p><strong>Disponível:</strong> <span data-cy="detalhes-disponivel">${disponivel}</span> unidade(s)</p>
      <div class="detalhe-compra">
        <label>Quantidade <input type="number" min="1" value="1" class="input-qtd" data-cy="detalhes-qtd"></label>
        <button type="button" class="btn-primary" data-cy="btn-detalhes-adicionar" data-id="${j.id}">Adicionar ao carrinho</button>
      </div>
    </div>`;
  el("modal-detalhes-jogo").hidden = false;
}

el("detalhes-jogo-conteudo").addEventListener("click", async (ev) => {
  const btn = ev.target.closest("button[data-cy=btn-detalhes-adicionar]");
  if (!btn) return;
  const quantidade = parseInt(el("detalhes-jogo-conteudo").querySelector("[data-cy=detalhes-qtd]").value, 10);
  el("modal-detalhes-jogo").hidden = true;
  await executarNoCarrinho(() => CarrinhoApi.adicionar(loja.clienteId, Number(btn.dataset.id), quantidade),
    "Jogo adicionado ao carrinho.");
});

el("btn-fechar-detalhes-jogo").addEventListener("click", () => { el("modal-detalhes-jogo").hidden = true; });

// --------------------- carrinho ---------------------
async function carregarCarrinho() {
  try {
    renderizarCarrinho(await CarrinhoApi.obter(loja.clienteId));
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
}

async function executarNoCarrinho(acao, mensagemSucesso) {
  limparMensagem();
  try {
    renderizarCarrinho(await acao());
    mostrarMensagem(mensagemSucesso, "sucesso");
    el("checkout").hidden = true;
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  } finally {
    await carregarCatalogo();
  }
}

function renderizarCarrinho(c) {
  loja.carrinho = c;

  const avisos = el("carrinho-avisos");
  avisos.hidden = c.avisos.length === 0;
  avisos.innerHTML = c.avisos.map((a) => `<div data-cy="aviso-carrinho">${escaparHtml(a)}</div>`).join("");

  // RN0044 — notificação 5 minutos antes de o bloqueio expirar
  const alerta = el("carrinho-alerta-expiracao");
  alerta.hidden = !c.alertaExpiracao;
  if (c.alertaExpiracao) {
    const min = Math.floor(c.segundosRestantes / 60);
    const seg = c.segundosRestantes % 60;
    alerta.textContent = `Atenção: faltam ${min} min ${seg} s para os itens do carrinho serem liberados. Finalize a compra antes do prazo.`;
  }

  const tbody = el("tbody-carrinho");
  tbody.innerHTML = "";
  c.itens.forEach((i) => {
    const tr = document.createElement("tr");
    tr.dataset.cy = "linha-carrinho";
    tr.dataset.itemId = i.id;
    tr.innerHTML = `
      <td>${escaparHtml(i.titulo)}</td>
      <td class="preco">${formatarMoeda(i.precoUnitario)}</td>
      <td><input type="number" min="1" value="${i.quantidade}" class="input-qtd" data-cy="carrinho-qtd"></td>
      <td class="preco" data-cy="carrinho-item-subtotal">${formatarMoeda(i.subtotal)}</td>
      <td class="acoes">
        ${iconBtn({ icon: "salvar", titulo: "Atualizar quantidade", dataCy: "btn-atualizar-qtd", id: i.id, variant: "icon-btn--success" })}
        ${iconBtn({ icon: "remover", titulo: "Remover do carrinho", dataCy: "btn-remover-item", id: i.id, variant: "icon-btn--danger" })}
      </td>`;
    tbody.appendChild(tr);
  });
  el("carrinho-vazio").hidden = c.itens.length > 0;

  // RNF0042 — itens retirados por prazo, informando o tempo parametrizado
  el("carrinho-removidos").hidden = c.itensRemovidos.length === 0;
  document.querySelector("[data-cy=msg-itens-removidos]").textContent =
    `Os itens abaixo foram retirados do carrinho porque o prazo de bloqueio de ${descreverPrazo(c.prazoBloqueioSegundos)} ` +
    "expirou sem a finalização da compra. Adicione-os novamente (ou descarte-os) para poder comprar.";
  const tbodyRemovidos = el("tbody-removidos");
  tbodyRemovidos.innerHTML = "";
  c.itensRemovidos.forEach((i) => {
    const tr = document.createElement("tr");
    tr.dataset.cy = "linha-removido";
    tr.innerHTML = `
      <td>${escaparHtml(i.titulo)}</td>
      <td>${i.quantidade}</td>
      <td class="acoes">
        <button type="button" class="btn-secondary btn-sm" data-cy="btn-readicionar" data-jogo-id="${i.jogoId}" data-quantidade="${i.quantidade}">Adicionar novamente</button>
        <button type="button" class="btn-secondary btn-sm" data-cy="btn-descartar-removido" data-id="${i.id}">Descartar</button>
      </td>`;
    tbodyRemovidos.appendChild(tr);
  });

  document.querySelector("[data-cy=carrinho-subtotal]").textContent = formatarMoeda(c.subtotal);
  el("btn-comprar").disabled = !c.podeComprar;
  agendarRevisaoDoCarrinho(c);
}

// Recarrega o carrinho quando a notificação de 5 minutos ou a expiração do bloqueio devem aparecer.
function agendarRevisaoDoCarrinho(c) {
  clearTimeout(loja.timerCarrinho);
  if (c.itens.length === 0) return;
  const espera = c.segundosRestantes > 300 ? c.segundosRestantes - 300 : c.segundosRestantes;
  loja.timerCarrinho = setTimeout(async () => {
    if (!loja.clienteId) return;
    await carregarCarrinho();
    await carregarCatalogo();
  }, espera * 1000 + 1000);
}

el("tbody-carrinho").addEventListener("click", async (ev) => {
  const btnAtualizar = ev.target.closest("button[data-cy=btn-atualizar-qtd]");
  const btnRemover = ev.target.closest("button[data-cy=btn-remover-item]");
  if (btnAtualizar) {
    const quantidade = parseInt(btnAtualizar.closest("tr").querySelector("[data-cy=carrinho-qtd]").value, 10);
    await executarNoCarrinho(() => CarrinhoApi.alterarQuantidade(loja.clienteId, btnAtualizar.dataset.id, quantidade),
      "Quantidade atualizada.");
  } else if (btnRemover) {
    await executarNoCarrinho(() => CarrinhoApi.remover(loja.clienteId, btnRemover.dataset.id), "Item removido do carrinho.");
  }
});

el("tbody-removidos").addEventListener("click", async (ev) => {
  const btnReadicionar = ev.target.closest("button[data-cy=btn-readicionar]");
  const btnDescartar = ev.target.closest("button[data-cy=btn-descartar-removido]");
  if (btnReadicionar) {
    await executarNoCarrinho(() => CarrinhoApi.adicionar(loja.clienteId, Number(btnReadicionar.dataset.jogoId),
      Number(btnReadicionar.dataset.quantidade)), "Item adicionado novamente ao carrinho.");
  } else if (btnDescartar) {
    await executarNoCarrinho(() => CarrinhoApi.remover(loja.clienteId, btnDescartar.dataset.id), "Item descartado.");
  }
});

// --------------------- checkout ---------------------
el("btn-comprar").addEventListener("click", abrirCheckout);
el("btn-cancelar-checkout").addEventListener("click", () => { el("checkout").hidden = true; });

async function abrirCheckout() {
  limparMensagem();
  try {
    const [enderecos, cartoes, cuponsTroca] = await Promise.all([
      EnderecoApi.listar(loja.clienteId), CartaoApi.listar(loja.clienteId), CupomApi.trocaDoCliente(loja.clienteId)]);
    loja.enderecos = enderecos.filter((e) => e.tipo !== "COBRANCA");
    loja.cartoes = cartoes;
    loja.cupons = [];
    loja.frete = null;

    el("checkout-endereco").innerHTML =
      loja.enderecos.map((e) => `<option value="${e.id}">${escaparHtml(`${e.apelido} — ${e.logradouro}, ${e.numero} — ${e.cidade}/${e.estado}`)}</option>`).join("") +
      '<option value="novo">Novo endereço de entrega…</option>';
    el("checkout-novo-endereco").querySelectorAll("input, select").forEach((campo) => {
      if (campo.type === "checkbox") campo.checked = false; else campo.value = "";
    });

    el("tbody-pagto-cartoes").innerHTML = cartoes.map((c) => `
      <tr data-cy="linha-cartao-pagamento" data-cartao-id="${c.id}">
        <td><input type="checkbox" data-cy="pagto-cartao-check"></td>
        <td>${escaparHtml(c.numeroMascarado)}${c.preferencial ? " (preferencial)" : ""}</td>
        <td>${escaparHtml(c.bandeira)}</td>
        <td><input type="text" class="input-valor" data-cy="pagto-cartao-valor"></td>
      </tr>`).join("");
    el("pagto-novo-check").checked = false;
    el("pagto-novo-cartao").hidden = true;
    ["pagto-novo-numero", "pagto-novo-nome", "pagto-novo-bandeira", "pagto-novo-cvv", "pagto-novo-valor"].forEach((id) => { el(id).value = ""; });
    el("pagto-novo-salvar").checked = false;
    el("checkout-cupom-codigo").value = "";

    el("cupons-troca-disponiveis").innerHTML = cuponsTroca.length === 0 ? "" :
      '<span class="hint">Seus cupons de troca:</span> ' + cuponsTroca.map((c) =>
        `<button type="button" class="btn-secondary btn-sm" data-cy="btn-usar-cupom-troca" data-codigo="${escaparHtml(c.codigo)}">${escaparHtml(c.codigo)} (${formatarMoeda(c.valor)})</button>`).join(" ");

    el("checkout").hidden = false;
    renderizarCupons();
    await selecionarEndereco();
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
}

el("checkout-endereco").addEventListener("change", selecionarEndereco);
el("checkout-novo-endereco").querySelector("[data-cy=novo-end-estado]").addEventListener("input", (ev) => {
  if (ev.target.value.trim().length === 2) calcularFrete(ev.target.value.trim());
});

async function selecionarEndereco() {
  const valor = el("checkout-endereco").value;
  const novo = valor === "novo";
  el("checkout-novo-endereco").hidden = !novo;
  loja.frete = null;
  if (novo) {
    const uf = el("checkout-novo-endereco").querySelector("[data-cy=novo-end-estado]").value.trim();
    if (uf.length === 2) await calcularFrete(uf); else atualizarTotais();
    return;
  }
  const endereco = loja.enderecos.find((e) => String(e.id) === valor);
  if (endereco) await calcularFrete(endereco.estado); else atualizarTotais();
}

// RF0034
async function calcularFrete(uf) {
  try {
    const resp = await CarrinhoApi.frete(loja.clienteId, uf);
    loja.frete = resp.valorFrete;
  } catch (erro) {
    loja.frete = null;
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
  atualizarTotais();
}

function totaisDaCompra() {
  const subtotal = Number(loja.carrinho ? loja.carrinho.subtotal : 0);
  const total = loja.frete == null ? null : subtotal + Number(loja.frete);
  const somaCupons = loja.cupons.reduce((s, c) => s + Number(c.valor), 0);
  const valorCupons = total == null ? somaCupons : Math.min(somaCupons, total);
  const restante = total == null ? null : Math.max(0, total - valorCupons);
  return { total, valorCupons, restante };
}

function atualizarTotais() {
  const { total, valorCupons, restante } = totaisDaCompra();
  document.querySelector("[data-cy=checkout-frete]").textContent = loja.frete == null ? "—" : formatarMoeda(loja.frete);
  document.querySelector("[data-cy=checkout-total]").textContent = total == null ? "—" : formatarMoeda(total);
  document.querySelector("[data-cy=checkout-valor-cupons]").textContent = formatarMoeda(valorCupons);
  document.querySelector("[data-cy=checkout-restante]").textContent = restante == null ? "—" : formatarMoeda(restante);
}

// --------------------- cupons (RF0037 / RN0033) ---------------------
async function aplicarCupom(codigo) {
  limparMensagem();
  if (!codigo) return;
  try {
    loja.cupons = await CupomApi.validar(loja.clienteId, [...loja.cupons.map((c) => c.codigo), codigo]);
    el("checkout-cupom-codigo").value = "";
    renderizarCupons();
    mostrarMensagem(`Cupom ${codigo.toUpperCase()} aplicado.`, "sucesso");
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
}

el("btn-aplicar-cupom").addEventListener("click", () => aplicarCupom(el("checkout-cupom-codigo").value.trim()));
el("cupons-troca-disponiveis").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button[data-cy=btn-usar-cupom-troca]");
  if (btn) aplicarCupom(btn.dataset.codigo);
});

function renderizarCupons() {
  el("lista-cupons").innerHTML = loja.cupons.map((c) => `
    <li data-cy="linha-cupom">${escaparHtml(c.codigo)} — ${c.tipo === "TROCA" ? "troca" : "promocional"} — ${formatarMoeda(c.valor)}
      <button type="button" class="btn-secondary btn-sm" data-cy="btn-remover-cupom" data-codigo="${escaparHtml(c.codigo)}">Remover</button>
    </li>`).join("");
  atualizarTotais();
}

el("lista-cupons").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button[data-cy=btn-remover-cupom]");
  if (!btn) return;
  loja.cupons = loja.cupons.filter((c) => c.codigo !== btn.dataset.codigo);
  renderizarCupons();
});

// --------------------- cartões (RF0036) ---------------------
function somaOutrosCartoes(campoAtual) {
  const campos = [...document.querySelectorAll("[data-cy=pagto-cartao-valor]")];
  if (el("pagto-novo-check").checked) campos.push(el("pagto-novo-valor"));
  return campos.filter((c) => c !== campoAtual && c.value).reduce((s, c) => s + lerValor(c.value), 0);
}

// Ao marcar um cartão, sugere o valor que ainda falta pagar.
function sugerirValor(campo) {
  const { restante } = totaisDaCompra();
  if (restante == null || campo.value) return;
  const falta = Math.max(0, restante - somaOutrosCartoes(campo));
  if (falta > 0) campo.value = falta.toFixed(2).replace(".", ",");
}

el("tbody-pagto-cartoes").addEventListener("change", (ev) => {
  if (!ev.target.matches("[data-cy=pagto-cartao-check]")) return;
  const campo = ev.target.closest("tr").querySelector("[data-cy=pagto-cartao-valor]");
  if (ev.target.checked) sugerirValor(campo); else campo.value = "";
});

el("pagto-novo-check").addEventListener("change", (ev) => {
  el("pagto-novo-cartao").hidden = !ev.target.checked;
  if (ev.target.checked) sugerirValor(el("pagto-novo-valor")); else el("pagto-novo-valor").value = "";
});

// --------------------- finalizar (RF0038) ---------------------
function montarPedido() {
  const pedido = { cupons: loja.cupons.map((c) => c.codigo), cartoes: [] };

  if (el("checkout-endereco").value === "novo") {
    const novo = {};
    el("checkout-novo-endereco").querySelectorAll("input[name], select[name]").forEach((campo) => { novo[campo.name] = campo.value.trim(); });
    pedido.novoEndereco = novo;
    pedido.salvarEnderecoNoPerfil = el("novo-end-salvar").checked;
  } else {
    pedido.enderecoId = Number(el("checkout-endereco").value);
  }

  document.querySelectorAll("[data-cy=linha-cartao-pagamento]").forEach((tr) => {
    if (tr.querySelector("[data-cy=pagto-cartao-check]").checked) {
      pedido.cartoes.push({ cartaoId: Number(tr.dataset.cartaoId), valor: lerValor(tr.querySelector("[data-cy=pagto-cartao-valor]").value) });
    }
  });
  if (el("pagto-novo-check").checked) {
    pedido.cartoes.push({
      novoCartao: {
        numero: el("pagto-novo-numero").value.trim(),
        nomeImpresso: el("pagto-novo-nome").value.trim(),
        bandeira: el("pagto-novo-bandeira").value || null,
        codigoSeguranca: el("pagto-novo-cvv").value.trim(),
        preferencial: false,
      },
      salvarNoPerfil: el("pagto-novo-salvar").checked,
      valor: lerValor(el("pagto-novo-valor").value),
    });
  }
  return pedido;
}

el("btn-finalizar-compra").addEventListener("click", async () => {
  limparMensagem();
  try {
    const pedido = await PedidoApi.finalizar(loja.clienteId, montarPedido());
    el("checkout").hidden = true;
    await carregarCarrinho();
    await Promise.all([carregarCatalogo(), carregarAreaDoCliente()]);
    const troco = pedido.cupomTrocoGerado
      ? ` Cupom de troca gerado com a diferença: ${pedido.cupomTrocoGerado} (${formatarMoeda(pedido.valorTroco)}).` : "";
    mostrarMensagem(`Compra ${pedido.codigo} finalizada com sucesso! Status: ${pedido.statusDescricao}.${troco}`, "sucesso");
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
    if (["RN0032", "RN0044", "RNF0042"].includes(erro.codigoRegra)) {
      el("checkout").hidden = true;
      await carregarCarrinho();
      await carregarCatalogo();
    }
  }
});

// --------------------- área do cliente: compras, trocas, cupons e notificações ---------------------
async function carregarAreaDoCliente() {
  clearTimeout(loja.timerPedidos);
  try {
    const [pedidos, trocas, cupons, notificacoes] = await Promise.all([
      PedidoApi.doCliente(loja.clienteId), TrocaApi.doCliente(loja.clienteId),
      CupomApi.trocaDoCliente(loja.clienteId), NotificacaoApi.listar(loja.clienteId)]);
    loja.pedidos = pedidos;
    loja.trocas = trocas;
    renderizarMinhasCompras(pedidos);
    renderizarMinhasTrocas(trocas);
    renderizarMeusCupons(cupons);
    renderizarNotificacoes(notificacoes);
    // enquanto houver compra aguardando a validação automática do pagamento, atualiza a área sozinha
    if (pedidos.some((p) => p.status === "EM_PROCESSAMENTO")) {
      loja.timerPedidos = setTimeout(() => { if (loja.clienteId) carregarAreaDoCliente(); }, 1500);
    }
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
}

function renderizarMinhasCompras(pedidos) {
  el("tbody-minhas-compras").innerHTML = pedidos.map((p) => {
    const podeTrocar = p.status === "ENTREGUE";
    const titulo = podeTrocar ? "Solicitar troca" : "Troca disponível apenas para pedidos ENTREGUE (RN0043)";
    return `
      <tr data-cy="linha-minha-compra" data-codigo="${p.codigo}">
        <td class="codigo">${p.codigo}</td>
        <td class="data">${formatarData(p.dataCompra)}</td>
        <td>${p.itens.map((i) => `${i.quantidade}× ${escaparHtml(i.titulo)}`).join("<br>")}</td>
        <td class="preco">${formatarMoeda(p.total)}</td>
        <td data-cy="cupom-troco-gerado">${p.cupomTrocoGerado ? `${p.cupomTrocoGerado} (${formatarMoeda(p.valorTroco)})` : "—"}</td>
        <td>${statusPedidoBadge(p)}</td>
        <td class="acoes">
          <button type="button" class="btn-secondary btn-sm" data-cy="btn-solicitar-troca" data-id="${p.id}"
                  title="${titulo}" ${podeTrocar ? "" : "disabled"}>Solicitar troca</button>
        </td>
      </tr>`;
  }).join("");
}

function renderizarMinhasTrocas(trocas) {
  el("minhas-trocas-vazio").hidden = trocas.length > 0;
  el("tbody-minhas-trocas").innerHTML = trocas.map((t) => `
    <tr data-cy="linha-minha-troca" data-codigo="${t.codigo}">
      <td class="codigo">${t.codigo}</td>
      <td class="codigo">${t.pedidoCodigo}</td>
      <td>${t.tipoDescricao}</td>
      <td>${t.itens.map((i) => `${i.quantidade}× ${escaparHtml(i.titulo)}`).join("<br>")}</td>
      <td class="preco">${formatarMoeda(t.valor)}</td>
      <td data-cy="troca-cupom-gerado">${escaparHtml(t.cupomGerado || "—")}</td>
      <td>${statusTrocaBadge(t)}</td>
    </tr>`).join("");
}

// RF0044 — cupons de troca disponíveis para usar em novas compras
function renderizarMeusCupons(cupons) {
  el("meus-cupons-vazio").hidden = cupons.length > 0;
  el("tbody-meus-cupons").innerHTML = cupons.map((c) => `
    <tr data-cy="linha-meu-cupom" data-codigo="${escaparHtml(c.codigo)}">
      <td class="codigo">${escaparHtml(c.codigo)}</td>
      <td class="preco">${formatarMoeda(c.valor)}</td>
    </tr>`).join("");
}

// RNF0046 — notificações ao cliente
function renderizarNotificacoes(notificacoes) {
  const naoLidas = notificacoes.filter((n) => !n.lida).length;
  el("painel-notificacoes").hidden = notificacoes.length === 0;
  document.querySelector("[data-cy=qtd-notificacoes-nao-lidas]").textContent = naoLidas;
  el("btn-marcar-lidas").hidden = naoLidas === 0;
  el("lista-notificacoes").innerHTML = notificacoes.map((n) => `
    <li data-cy="linha-notificacao" class="${n.lida ? "lida" : "nao-lida"}">
      <span class="data">${formatarData(n.dataHora)}</span> ${escaparHtml(n.mensagem)}
    </li>`).join("");
}

el("btn-marcar-lidas").addEventListener("click", async () => {
  try {
    await NotificacaoApi.marcarComoLidas(loja.clienteId);
    await carregarAreaDoCliente();
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
});

// --------------------- solicitar troca (RF0040 / RN0041 / RN0043) ---------------------
el("tbody-minhas-compras").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button[data-cy=btn-solicitar-troca]");
  if (btn && !btn.disabled) abrirModalTroca(Number(btn.dataset.id));
});

function quantidadeEmTroca(pedidoItemId) {
  return (loja.trocas || []).flatMap((t) => t.itens)
    .filter((i) => i.pedidoItemId === pedidoItemId)
    .reduce((soma, i) => soma + i.quantidade, 0);
}

function abrirModalTroca(pedidoId) {
  limparMensagem();
  const pedido = loja.pedidos.find((p) => p.id === pedidoId);
  loja.pedidoTroca = pedido;
  el("troca-pedido-codigo").textContent = pedido.codigo;
  el("troca-compra-inteira").checked = false;
  el("tbody-itens-troca").innerHTML = pedido.itens.map((i) => {
    const disponivel = i.quantidade - quantidadeEmTroca(i.id);
    return `
      <tr data-cy="linha-item-troca" data-item-id="${i.id}">
        <td>${escaparHtml(i.titulo)}</td>
        <td>${i.quantidade}</td>
        <td data-cy="troca-disponivel">${disponivel}</td>
        <td><input type="number" min="0" max="${disponivel}" value="0" class="input-qtd" data-cy="troca-qtd"
                   ${disponivel === 0 ? "disabled" : ""}></td>
      </tr>`;
  }).join("");
  el("modal-troca").hidden = false;
}

el("troca-compra-inteira").addEventListener("change", (ev) => {
  document.querySelectorAll("[data-cy=troca-qtd]").forEach((campo) => { campo.disabled = ev.target.checked; });
});

el("btn-cancelar-troca").addEventListener("click", () => { el("modal-troca").hidden = true; });

el("btn-confirmar-troca").addEventListener("click", async () => {
  const compraInteira = el("troca-compra-inteira").checked;
  const itens = [...document.querySelectorAll("[data-cy=linha-item-troca]")]
    .map((tr) => ({ pedidoItemId: Number(tr.dataset.itemId), quantidade: parseInt(tr.querySelector("[data-cy=troca-qtd]").value, 10) || 0 }))
    .filter((i) => i.quantidade > 0);
  try {
    const trocas = await TrocaApi.solicitar(loja.clienteId, loja.pedidoTroca.id, { compraInteira, itens: compraInteira ? [] : itens });
    el("modal-troca").hidden = true;
    mostrarMensagem(`Troca solicitada: ${trocas.map((t) => t.codigo).join(", ")} — status ${trocas[0].statusDescricao}.`, "sucesso");
    await carregarAreaDoCliente();
  } catch (erro) {
    el("modal-troca").hidden = true;
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
});
