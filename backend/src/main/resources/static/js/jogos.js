// Gestão de jogos (administrador e gerente de vendas):
// RF0011 cadastro completo (RN0011) com preço pelo grupo de precificação (RN0012 / RN0013),
// RF0014 alteração com validação da margem (RN0014), RF0015 consulta com filtros,
// RF0012 / RF0016 inativação e ativação com categoria e justificativa (RN0015 / RN0017),
// RF0013 inativação automática (RN0016), RF0051 / RF0052 entrada em estoque (RN0050, RN0051, RN0061, RN0062, RNF0064).

ICONS.entrada = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M12 11v6"/><path d="M9 14h6"/></svg>';

const jogosAdmin = {
  grupos: [],
  categorias: [],
  situacoes: { inativacao: [], ativacao: [] },
  jogoEmEdicao: null,
};

const numeroOuNulo = (texto) => {
  const limpo = String(texto ?? "").trim().replace(/\./g, (m, i, s) => (s.includes(",") ? "" : m)).replace(",", ".");
  if (limpo === "") return null;
  const n = Number(limpo);
  return Number.isFinite(n) ? n : NaN;
};
const textoOuNulo = (texto) => (String(texto ?? "").trim() === "" ? null : String(texto).trim());
const decimalBr = (v) => (v == null ? "" : String(v).replace(".", ","));

document.querySelector('[data-tab="tab-jogos"]').addEventListener("click", abrirGestaoJogos);

async function abrirGestaoJogos() {
  limparMensagem();
  try {
    const [grupos, categorias, situacoes, todos] = await Promise.all([
      GrupoApi.listar(), AnaliseApi.categorias(), JogoApi.categoriasSituacao(), JogoApi.consultar({}),
    ]);
    jogosAdmin.grupos = grupos;
    jogosAdmin.categorias = categorias;
    jogosAdmin.situacoes = situacoes;
    preencherOpcoesFiltros(todos);
    renderizarGrupos();
    await Promise.all([consultarJogos(), carregarParametrosInativacao()]);
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
}

function opcoes(lista, rotuloVazio, valorSelecionado) {
  return `<option value="">${rotuloVazio}</option>` + lista.map((o) => {
    const valor = typeof o === "object" ? o.valor : o;
    const rotulo = typeof o === "object" ? o.rotulo : o;
    return `<option value="${escaparHtml(valor)}" ${String(valor) === String(valorSelecionado ?? "") ? "selected" : ""}>${escaparHtml(rotulo)}</option>`;
  }).join("");
}

function preencherOpcoesFiltros(jogos) {
  const form = el("form-filtro-jogos");
  const plataformas = [...new Set(jogos.map((j) => j.plataforma))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const categorias = [...new Set([...jogosAdmin.categorias, ...jogos.flatMap((j) => j.categorias)])].sort((a, b) => a.localeCompare(b, "pt-BR"));
  jogosAdmin.categorias = categorias;
  form.elements["plataforma"].innerHTML = opcoes(plataformas, "Todas", form.elements["plataforma"].value);
  form.elements["categoria"].innerHTML = opcoes(categorias, "Todas", form.elements["categoria"].value);
  form.elements["grupoPrecificacaoId"].innerHTML = opcoes(
    jogosAdmin.grupos.map((g) => ({ valor: g.id, rotulo: g.nome })), "Todos", form.elements["grupoPrecificacaoId"].value);
  el("lista-plataformas").innerHTML = plataformas.map((p) => `<option value="${escaparHtml(p)}">`).join("");
  el("lista-categorias-jogo").innerHTML = categorias.map((c) => `<option value="${escaparHtml(c)}">`).join("");
}

// --------------------- RF0015 — consulta ---------------------
el("form-filtro-jogos").addEventListener("submit", (ev) => {
  ev.preventDefault();
  limparMensagem();
  consultarJogos();
});

el("btn-limpar-filtros-jogos").addEventListener("click", () => {
  el("form-filtro-jogos").reset();
  consultarJogos();
});

function filtrosDaConsulta() {
  const dados = Object.fromEntries(new FormData(el("form-filtro-jogos")).entries());
  Object.keys(dados).forEach((k) => { dados[k] = String(dados[k]).trim(); });
  return dados;
}

async function consultarJogos() {
  try {
    const jogos = await JogoApi.consultar(filtrosDaConsulta());
    renderizarJogos(jogos);
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
}

function renderizarJogos(jogos) {
  el("jogos-total").textContent = `${jogos.length} jogo(s) encontrado(s).`;
  el("tbody-jogos").innerHTML = jogos.map((j) => {
    const adicionais = j.categoriasAdicionais.length ? ` · ${j.categoriasAdicionais.map(escaparHtml).join(" · ")}` : "";
    const acaoSituacao = j.ativo
      ? iconBtn({ icon: "inativar", titulo: "Inativar jogo", dataCy: "btn-inativar-jogo", id: j.id, variant: "icon-btn--danger" })
      : iconBtn({ icon: "reativar", titulo: "Ativar jogo", dataCy: "btn-ativar-jogo", id: j.id, variant: "icon-btn--success" });
    return `
      <tr data-cy="linha-jogo" data-jogo-id="${j.id}" data-codigo="${escaparHtml(j.codigo)}" class="${j.ativo ? "" : "linha-inativa"}">
        <td class="codigo" data-cy="jogo-codigo">${escaparHtml(j.codigo)}</td>
        <td data-cy="jogo-titulo-linha">${escaparHtml(j.titulo)}<div class="hint">${escaparHtml(j.edicao || "")}</div></td>
        <td>${chipPlataforma(j.plataforma)}</td>
        <td class="categorias-jogo" data-cy="jogo-categorias"><strong>${escaparHtml(j.genero)}</strong>${adicionais}</td>
        <td>${seloClassificacao(j.classificacaoIndicativa)}</td>
        <td data-cy="jogo-grupo-linha">${escaparHtml(j.grupoPrecificacao || "—")}</td>
        <td class="preco" data-cy="jogo-preco-linha" data-preco="${j.preco}">${formatarMoeda(j.preco)}</td>
        <td data-cy="jogo-estoque-linha">${j.estoque}</td>
        <td><span class="status-badge ${j.ativo ? "ATIVO" : "INATIVO"}" data-cy="jogo-situacao"
              title="${escaparHtml(j.ativo ? "" : `${j.categoriaInativacao || ""}: ${j.justificativaInativacao || ""}`)}">${j.ativo ? "ATIVO" : "INATIVO"}</span></td>
        <td class="acoes">
          ${iconBtn({ icon: "editar", titulo: "Alterar jogo", dataCy: "btn-editar-jogo", id: j.id })}
          ${iconBtn({ icon: "entrada", titulo: "Entrada em estoque", dataCy: "btn-entrada-jogo", id: j.id })}
          ${acaoSituacao}
        </td>
      </tr>`;
  }).join("");
}

el("tbody-jogos").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button[data-cy]");
  if (!btn) return;
  limparMensagem();
  const id = Number(btn.dataset.id);
  if (btn.dataset.cy === "btn-editar-jogo") abrirModalJogo(id);
  if (btn.dataset.cy === "btn-entrada-jogo") abrirModalEntrada(id);
  if (btn.dataset.cy === "btn-inativar-jogo") abrirModalSituacao(id, "inativar");
  if (btn.dataset.cy === "btn-ativar-jogo") abrirModalSituacao(id, "ativar");
});

// --------------------- RF0011 / RF0014 — cadastro e alteração ---------------------
el("btn-novo-jogo").addEventListener("click", () => {
  limparMensagem();
  abrirModalJogo(null);
});

function renderizarChipsCategorias(selecionadas, principal) {
  el("jogo-categorias-adicionais").innerHTML = jogosAdmin.categorias.map((c) => `
    <label class="chip-categoria">
      <input type="checkbox" data-cy="jogo-categoria-adicional" value="${escaparHtml(c)}"
             ${selecionadas.includes(c) ? "checked" : ""} ${c === principal ? "disabled" : ""}>${escaparHtml(c)}
    </label>`).join("");
}

function modoDoFormulario(modo) {
  document.querySelectorAll("#form-jogo [data-modo]").forEach((campo) => {
    campo.hidden = campo.dataset.modo !== modo;
  });
  el("campo-justificativa-preco").hidden = modo !== "alteracao" || perfilAtual() !== "GERENTE_VENDAS";
}

async function abrirModalJogo(id) {
  const form = el("form-jogo");
  form.reset();
  form.elements["grupoPrecificacaoId"].innerHTML = opcoes(
    jogosAdmin.grupos.map((g) => ({ valor: g.id, rotulo: `${g.nome} — margem ${decimalBr(g.margemLucro)}%` })), "Selecione");
  jogosAdmin.jogoEmEdicao = null;
  if (id == null) {
    el("modal-jogo-titulo").textContent = "Novo jogo";
    el("modal-jogo-codigo").textContent = "O código do jogo (JOG-000000) é gerado ao salvar. O estoque começa em 0 e cresce pelas entradas em estoque.";
    form.elements["id"].value = "";
    renderizarChipsCategorias([], "");
    modoDoFormulario("cadastro");
  } else {
    try {
      const j = await JogoApi.detalhar(id);
      jogosAdmin.jogoEmEdicao = j;
      el("modal-jogo-titulo").textContent = `Alterar ${j.titulo}`;
      el("modal-jogo-codigo").textContent = `Código ${j.codigo} · custo de referência ${formatarMoeda(j.valorCusto)} · estoque ${j.estoque}`;
      ["id", "titulo", "plataforma", "edicao", "ano", "desenvolvedora", "distribuidora", "classificacaoIndicativa",
        "codigoProduto", "codigoBarras", "quantidadeMidias", "genero", "sinopse", "grupoPrecificacaoId"].forEach((campo) => {
        form.elements[campo].value = j[campo] ?? "";
      });
      ["alturaCm", "larguraCm", "profundidadeCm", "pesoKg", "preco"].forEach((campo) => {
        form.elements[campo].value = decimalBr(j[campo]);
      });
      renderizarChipsCategorias(j.categoriasAdicionais, j.genero);
      modoDoFormulario("alteracao");
    } catch (erro) {
      mostrarMensagem(mensagemDeErro(erro), "erro");
      return;
    }
  }
  atualizarPrecoCalculado();
  el("modal-jogo").hidden = false;
}

// mostra o preço que o grupo forma (cadastro) ou o mínimo permitido pela margem (alteração)
function atualizarPrecoCalculado() {
  const form = el("form-jogo");
  const grupo = jogosAdmin.grupos.find((g) => String(g.id) === form.elements["grupoPrecificacaoId"].value);
  const alvo = el("jogo-preco-calculado");
  alvo.className = "hint preco-calculado";
  if (!grupo) { alvo.textContent = ""; return; }
  const fator = 1 + Number(grupo.margemLucro) / 100;
  if (!jogosAdmin.jogoEmEdicao) {
    const custo = numeroOuNulo(form.elements["valorCusto"].value);
    alvo.innerHTML = custo > 0
      ? `Preço de venda calculado: <strong data-cy="preco-previsto">${formatarMoeda(Math.round(custo * fator * 100) / 100)}</strong> (custo × ${decimalBr(fator.toFixed(4).replace(/0+$/, ""))})`
      : `O preço de venda será o valor de custo + ${decimalBr(grupo.margemLucro)}% de margem do grupo ${escaparHtml(grupo.nome)}.`;
  } else {
    const minimo = Math.round(Number(jogosAdmin.jogoEmEdicao.valorCusto) * fator * 100) / 100;
    alvo.innerHTML = `Preço mínimo pela margem do grupo: <strong data-cy="preco-minimo">${formatarMoeda(minimo)}</strong>. `
      + (perfilAtual() === "GERENTE_VENDAS"
        ? "Como gerente de vendas, você pode autorizar um preço menor informando a justificativa."
        : "Um preço menor só pode ser autorizado pelo gerente de vendas (RN0014).");
  }
}

["grupoPrecificacaoId", "valorCusto"].forEach((campo) => {
  el("form-jogo").elements[campo].addEventListener("input", atualizarPrecoCalculado);
});
el("form-jogo").elements["genero"].addEventListener("change", (ev) => {
  const marcadas = [...document.querySelectorAll("[data-cy=jogo-categoria-adicional]:checked")].map((c) => c.value)
    .filter((c) => c !== ev.target.value);
  renderizarChipsCategorias(marcadas, ev.target.value.trim());
});

el("btn-fechar-jogo").addEventListener("click", () => { el("modal-jogo").hidden = true; });

el("form-jogo").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  limparMensagem();
  const f = ev.target.elements;
  const id = f["id"].value;
  const payload = {
    titulo: textoOuNulo(f["titulo"].value),
    plataforma: textoOuNulo(f["plataforma"].value),
    genero: textoOuNulo(f["genero"].value),
    categoriasAdicionais: [...document.querySelectorAll("[data-cy=jogo-categoria-adicional]:checked")].map((c) => c.value),
    desenvolvedora: textoOuNulo(f["desenvolvedora"].value),
    distribuidora: textoOuNulo(f["distribuidora"].value),
    classificacaoIndicativa: textoOuNulo(f["classificacaoIndicativa"].value),
    ano: numeroOuNulo(f["ano"].value),
    edicao: textoOuNulo(f["edicao"].value),
    codigoProduto: textoOuNulo(f["codigoProduto"].value),
    quantidadeMidias: numeroOuNulo(f["quantidadeMidias"].value),
    sinopse: textoOuNulo(f["sinopse"].value),
    alturaCm: numeroOuNulo(f["alturaCm"].value),
    larguraCm: numeroOuNulo(f["larguraCm"].value),
    profundidadeCm: numeroOuNulo(f["profundidadeCm"].value),
    pesoKg: numeroOuNulo(f["pesoKg"].value),
    codigoBarras: textoOuNulo(f["codigoBarras"].value),
    grupoPrecificacaoId: numeroOuNulo(f["grupoPrecificacaoId"].value),
    valorCusto: id ? null : numeroOuNulo(f["valorCusto"].value),
    preco: id ? numeroOuNulo(f["preco"].value) : null,
    justificativaPreco: id ? textoOuNulo(f["justificativaPreco"].value) : null,
  };
  const invalido = Object.entries(payload).find(([, v]) => Number.isNaN(v));
  if (invalido) {
    mostrarMensagem(`Valor numérico inválido no campo ${invalido[0]}.`, "erro");
    return;
  }
  try {
    const jogo = id ? await JogoApi.alterar(id, payload) : await JogoApi.cadastrar(payload);
    el("modal-jogo").hidden = true;
    mostrarMensagem(id
      ? `Jogo ${jogo.codigo} — ${jogo.titulo} alterado. Preço de venda ${formatarMoeda(jogo.preco)}.`
      : `Jogo ${jogo.codigo} — ${jogo.titulo} cadastrado com preço de venda ${formatarMoeda(jogo.preco)} (grupo ${jogo.grupoPrecificacao}).`,
    "sucesso");
    preencherOpcoesFiltros(await JogoApi.consultar({}));
    await consultarJogos();
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
});

// --------------------- RF0012 / RF0016 — inativação e ativação manuais ---------------------
async function abrirModalSituacao(id, acao) {
  const form = el("form-situacao-jogo");
  form.reset();
  form.elements["id"].value = id;
  form.elements["acao"].value = acao;
  const lista = acao === "inativar" ? jogosAdmin.situacoes.inativacao : jogosAdmin.situacoes.ativacao;
  form.elements["categoria"].innerHTML = opcoes(lista.map((c) => ({ valor: c.valor, rotulo: c.descricao })), "Selecione");
  el("situacao-jogo-titulo").textContent = acao === "inativar" ? "Inativar jogo" : "Ativar jogo";
  el("btn-confirmar-situacao").textContent = acao === "inativar" ? "Inativar" : "Ativar";
  const linha = document.querySelector(`[data-cy=linha-jogo][data-jogo-id="${id}"]`);
  el("situacao-jogo-nome").textContent = linha
    ? `${linha.dataset.codigo} — ${linha.querySelector("[data-cy=jogo-titulo-linha]").firstChild.textContent}` : "";
  el("modal-situacao-jogo").hidden = false;
  await carregarHistoricoSituacao(id);
}

async function carregarHistoricoSituacao(id) {
  try {
    const historico = await JogoApi.situacoes(id);
    el("tbody-situacoes").innerHTML = historico.length ? historico.map((s) => `
      <tr data-cy="linha-situacao">
        <td class="data">${formatarData(s.data)}</td>
        <td><span class="status-badge ${s.tipo === "ATIVACAO" ? "ATIVO" : "INATIVO"}">${s.tipo === "ATIVACAO" ? "ATIVAÇÃO" : "INATIVAÇÃO"}</span>
            ${s.automatica ? '<span class="selo-auto">automática</span>' : ""}</td>
        <td data-cy="situacao-categoria-linha">${escaparHtml(s.categoria)}</td>
        <td data-cy="situacao-justificativa-linha">${escaparHtml(s.justificativa)}</td>
      </tr>`).join("") : `<tr><td colspan="4" class="hint">Sem ativações ou inativações registradas.</td></tr>`;
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
}

el("btn-fechar-situacao").addEventListener("click", () => { el("modal-situacao-jogo").hidden = true; });

el("form-situacao-jogo").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  limparMensagem();
  const f = ev.target.elements;
  const id = f["id"].value;
  try {
    const jogo = f["acao"].value === "inativar"
      ? await JogoApi.inativar(id, f["categoria"].value || null, f["justificativa"].value)
      : await JogoApi.ativar(id, f["categoria"].value || null, f["justificativa"].value);
    el("modal-situacao-jogo").hidden = true;
    mostrarMensagem(`Jogo ${jogo.codigo} — ${jogo.titulo} ${jogo.ativo ? "ativado" : "inativado"}.`, "sucesso");
    await consultarJogos();
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
});

// --------------------- RF0051 / RF0052 — entrada em estoque ---------------------
async function abrirModalEntrada(id) {
  const form = el("form-entrada");
  form.reset();
  form.elements["id"].value = id;
  form.elements["dataEntrada"].value = dataIso(new Date());
  const linha = document.querySelector(`[data-cy=linha-jogo][data-jogo-id="${id}"]`);
  el("entrada-jogo-nome").textContent = linha
    ? `${linha.dataset.codigo} — ${linha.querySelector("[data-cy=jogo-titulo-linha]").firstChild.textContent} · estoque atual ${linha.querySelector("[data-cy=jogo-estoque-linha]").textContent}`
    : "";
  el("modal-entrada").hidden = false;
  await carregarEntradas(id);
}

async function carregarEntradas(id) {
  try {
    const entradas = await JogoApi.entradas(id);
    el("tbody-entradas").innerHTML = entradas.length ? entradas.map((e) => `
      <tr data-cy="linha-entrada">
        <td class="data">${new Date(e.dataEntrada + "T00:00:00").toLocaleDateString("pt-BR")}</td>
        <td data-cy="entrada-quantidade-linha">${e.quantidade}</td>
        <td class="preco">${formatarMoeda(e.valorCusto)}</td>
        <td>${escaparHtml(e.fornecedor)}</td>
        <td class="preco" data-cy="entrada-preco-linha">${formatarMoeda(e.precoVendaResultante)}</td>
      </tr>`).join("") : `<tr><td colspan="5" class="hint">Nenhuma entrada registrada.</td></tr>`;
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
}

el("btn-fechar-entrada").addEventListener("click", () => { el("modal-entrada").hidden = true; });

el("form-entrada").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  limparMensagem();
  const f = ev.target.elements;
  const id = f["id"].value;
  const quantidade = numeroOuNulo(f["quantidade"].value);
  const valorCusto = numeroOuNulo(f["valorCusto"].value);
  try {
    const entrada = await JogoApi.registrarEntrada(id, {
      quantidade: Number.isNaN(quantidade) ? null : quantidade,
      valorCusto: Number.isNaN(valorCusto) ? null : valorCusto,
      fornecedor: textoOuNulo(f["fornecedor"].value),
      dataEntrada: f["dataEntrada"].value || null,
    });
    mostrarMensagem(`Entrada de ${entrada.quantidade} unidade(s) registrada. Preço de venda: ${formatarMoeda(entrada.precoVendaResultante)}.`, "sucesso");
    f["quantidade"].value = "";
    f["valorCusto"].value = "";
    await Promise.all([carregarEntradas(id), consultarJogos()]);
    const linha = document.querySelector(`[data-cy=linha-jogo][data-jogo-id="${id}"]`);
    if (linha) {
      el("entrada-jogo-nome").textContent = `${linha.dataset.codigo} — ${linha.querySelector("[data-cy=jogo-titulo-linha]").firstChild.textContent} · estoque atual ${linha.querySelector("[data-cy=jogo-estoque-linha]").textContent}`;
    }
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
});

// --------------------- RN0012 / RN0013 — grupos de precificação ---------------------
function renderizarGrupos() {
  el("tbody-grupos").innerHTML = jogosAdmin.grupos.map((g) => `
    <tr data-cy="linha-grupo" data-grupo-id="${g.id}">
      <td data-cy="grupo-nome">${escaparHtml(g.nome)}</td>
      <td class="hint">${escaparHtml(g.descricao || "")}</td>
      <td><input type="text" class="input-margem" data-cy="input-margem" value="${decimalBr(g.margemLucro)}"></td>
      <td class="acoes">${iconBtn({ icon: "salvar", titulo: "Salvar margem", dataCy: "btn-salvar-margem", id: g.id, variant: "icon-btn--success" })}</td>
    </tr>`).join("");
}

el("tbody-grupos").addEventListener("click", async (ev) => {
  const btn = ev.target.closest("button[data-cy=btn-salvar-margem]");
  if (!btn) return;
  limparMensagem();
  const margem = numeroOuNulo(btn.closest("tr").querySelector("[data-cy=input-margem]").value);
  try {
    const grupo = await GrupoApi.alterarMargem(btn.dataset.id, Number.isNaN(margem) ? null : margem);
    mostrarMensagem(`Margem do grupo ${grupo.nome} alterada para ${decimalBr(grupo.margemLucro)}%.`, "sucesso");
    jogosAdmin.grupos = await GrupoApi.listar();
    renderizarGrupos();
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
});

// --------------------- RF0013 / RN0016 — inativação automática ---------------------
async function carregarParametrosInativacao() {
  const parametros = await ParametroApi.listar();
  const valor = parametros.find((p) => p.chave === "INATIVACAO_VALOR_MINIMO_VENDAS");
  const dias = parametros.find((p) => p.chave === "INATIVACAO_PERIODO_DIAS");
  const form = el("form-inativacao-automatica");
  if (valor) form.elements["valorMinimo"].value = decimalBr(valor.valor);
  if (dias) form.elements["periodoDias"].value = dias.valor;
}

el("form-inativacao-automatica").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  limparMensagem();
  const f = ev.target.elements;
  try {
    const valor = numeroOuNulo(f["valorMinimo"].value);
    await ParametroApi.alterar("INATIVACAO_VALOR_MINIMO_VENDAS", Number.isNaN(valor) || valor == null ? f["valorMinimo"].value : valor.toFixed(2));
    await ParametroApi.alterar("INATIVACAO_PERIODO_DIAS", f["periodoDias"].value);
    mostrarMensagem("Parâmetros da inativação automática salvos.", "sucesso");
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
});

el("btn-executar-inativacao").addEventListener("click", async () => {
  limparMensagem();
  try {
    const r = await JogoApi.inativacaoAutomatica();
    const lista = r.inativados.length
      ? `<ul>${r.inativados.map((j) => `<li data-cy="jogo-inativado-auto">${escaparHtml(j.codigo)} — ${escaparHtml(j.titulo)} (${escaparHtml(j.plataforma)}): vendas de ${formatarMoeda(j.vendas)}</li>`).join("")}</ul>`
      : "";
    el("resultado-inativacao").innerHTML = `
      <strong data-cy="resumo-inativacao">${r.inativados.length} jogo(s) inativado(s)</strong>
      <span class="hint">· ${r.analisados} jogo(s) ativo(s) sem estoque analisado(s) · vendas mínimas de ${formatarMoeda(r.valorMinimo)} nos últimos ${r.periodoDias} dias</span>
      ${lista}`;
    el("resultado-inativacao").hidden = false;
    await consultarJogos();
  } catch (erro) {
    mostrarMensagem(mensagemDeErro(erro), "erro");
  }
});
