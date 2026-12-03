// Cliente HTTP simples para a API REST do módulo de Cliente (Nexus).
// Mesma origem do backend (servido pelo próprio Spring Boot) - sem necessidade de CORS.

const API_BASE = "/api/clientes";

// Escapa um texto antes de colocá-lo em innerHTML: nome, título ou código digitado com HTML
// (ex.: <img src=x onerror=...>) aparece como texto e não é executado na tela (XSS).
function escaparHtml(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function apiRequest(path, options = {}) {
  return apiRequestUrl(API_BASE + path, options);
}

// Perfil escolhido na barra superior (o sistema não tem login); a API o recebe no cabeçalho X-Perfil.
function perfilAtual() {
  const campo = document.getElementById("perfil-usuario");
  return campo ? campo.value : "CLIENTE";
}

// Perfis com acesso às telas administrativas: administrador e gerente de vendas (RN0014).
function perfilAdministrativo() {
  return ["ADMINISTRADOR", "GERENTE_VENDAS"].includes(perfilAtual());
}

const PERFIL_DESCRICAO = { CLIENTE: "cliente", ADMINISTRADOR: "administrador", GERENTE_VENDAS: "gerente de vendas" };

async function apiRequestUrl(url, options = {}) {
  const resp = await fetch(url, {
    headers: { "Content-Type": "application/json", "X-Perfil": perfilAtual() },
    ...options,
  });

  if (resp.status === 204) return null;

  const data = await resp.json().catch(() => null);

  if (!resp.ok) {
    const erro = new Error((data && data.mensagem) || "Erro inesperado.");
    erro.codigoRegra = data && data.codigoRegra;
    erro.detalhes = (data && data.detalhes) || [];
    erro.status = resp.status;
    throw erro;
  }
  return data;
}

const ClienteApi = {
  cadastrar: (payload) => apiRequest("", { method: "POST", body: JSON.stringify(payload) }),
  consultar: (filtros) => {
    const params = new URLSearchParams();
    Object.entries(filtros || {}).forEach(([k, v]) => { if (v) params.set(k, v); });
    const qs = params.toString();
    return apiRequest(qs ? `?${qs}` : "");
  },
  buscarPorId: (id) => apiRequest(`/${id}`),
  alterar: (id, payload) => apiRequest(`/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  alterarSenha: (id, payload) => apiRequest(`/${id}/senha`, { method: "PATCH", body: JSON.stringify(payload) }),
  inativar: (id) => apiRequest(`/${id}/inativar`, { method: "PATCH" }),
  reativar: (id) => apiRequest(`/${id}/reativar`, { method: "PATCH" }),
};

// RF0026 — endereços do cliente
const EnderecoApi = {
  listar: (clienteId) => apiRequest(`/${clienteId}/enderecos`),
  cadastrar: (clienteId, payload) => apiRequest(`/${clienteId}/enderecos`, { method: "POST", body: JSON.stringify(payload) }),
  remover: (clienteId, enderecoId) => apiRequest(`/${clienteId}/enderecos/${enderecoId}`, { method: "DELETE" }),
};

// RF0027 — cartões do cliente
const CartaoApi = {
  listar: (clienteId) => apiRequest(`/${clienteId}/cartoes`),
  cadastrar: (clienteId, payload) => apiRequest(`/${clienteId}/cartoes`, { method: "POST", body: JSON.stringify(payload) }),
  remover: (clienteId, cartaoId) => apiRequest(`/${clienteId}/cartoes/${cartaoId}`, { method: "DELETE" }),
  marcarPreferencial: (clienteId, cartaoId) => apiRequest(`/${clienteId}/cartoes/${cartaoId}/preferencial`, { method: "PATCH" }),
};

// ===================== Vendas =====================
const json = (method, body) => ({ method, body: JSON.stringify(body) });

const JogoApi = {
  catalogo: (clienteId) => apiRequestUrl(`/api/jogos${clienteId ? `?clienteId=${clienteId}` : ""}`),
  estoque: () => apiRequestUrl("/api/jogos/estoque"),
  cadastrar: (payload) => apiRequestUrl("/api/jogos", json("POST", payload)),
  ajustarEstoque: (id, estoque) => apiRequestUrl(`/api/jogos/${id}/estoque`, json("PATCH", { estoque })),
  // RF0011–RF0016 — cadastro completo, consulta, alteração, inativação e ativação (administrador)
  consultar: (filtros) => {
    const params = new URLSearchParams();
    Object.entries(filtros || {}).forEach(([k, v]) => { if (v !== "" && v != null) params.set(k, v); });
    return apiRequestUrl(`/api/jogos/consulta?${params}`);
  },
  detalhar: (id) => apiRequestUrl(`/api/jogos/${id}`),
  alterar: (id, payload) => apiRequestUrl(`/api/jogos/${id}`, json("PUT", payload)),
  inativar: (id, categoria, justificativa) => apiRequestUrl(`/api/jogos/${id}/inativar`, json("PATCH", { categoria, justificativa })),
  ativar: (id, categoria, justificativa) => apiRequestUrl(`/api/jogos/${id}/ativar`, json("PATCH", { categoria, justificativa })),
  situacoes: (id) => apiRequestUrl(`/api/jogos/${id}/situacoes`),
  categoriasSituacao: () => apiRequestUrl("/api/jogos/categorias-situacao"),
  inativacaoAutomatica: () => apiRequestUrl("/api/jogos/inativacao-automatica", { method: "POST" }),
  // RF0051 / RF0052 — entrada em estoque
  registrarEntrada: (id, payload) => apiRequestUrl(`/api/jogos/${id}/entradas`, json("POST", payload)),
  entradas: (id) => apiRequestUrl(`/api/jogos/${id}/entradas`),
};

// RN0012 / RN0013 — grupos de precificação e margem de lucro
const GrupoApi = {
  listar: () => apiRequestUrl("/api/grupos-precificacao"),
  alterarMargem: (id, margemLucro) => apiRequestUrl(`/api/grupos-precificacao/${id}`, json("PUT", { margemLucro })),
};

// RF0031 / RF0032 / RF0034
const CarrinhoApi = {
  obter: (clienteId) => apiRequest(`/${clienteId}/carrinho`),
  adicionar: (clienteId, jogoId, quantidade) => apiRequest(`/${clienteId}/carrinho/itens`, json("POST", { jogoId, quantidade })),
  alterarQuantidade: (clienteId, itemId, quantidade) => apiRequest(`/${clienteId}/carrinho/itens/${itemId}`, json("PUT", { quantidade })),
  remover: (clienteId, itemId) => apiRequest(`/${clienteId}/carrinho/itens/${itemId}`, { method: "DELETE" }),
  frete: (clienteId, estado) => apiRequest(`/${clienteId}/carrinho/frete`, json("POST", { estado })),
};

// Compras: finalização, consulta, despacho e entrega (a validação do pagamento é automática)
const PedidoApi = {
  finalizar: (clienteId, payload) => apiRequest(`/${clienteId}/pedidos`, json("POST", payload)),
  doCliente: (clienteId) => apiRequest(`/${clienteId}/pedidos`),
  listar: (status) => apiRequestUrl(`/api/pedidos${status ? `?status=${status}` : ""}`),
  despachar: (id) => apiRequestUrl(`/api/pedidos/${id}/despachar`, { method: "PATCH" }),
  confirmarEntrega: (id) => apiRequestUrl(`/api/pedidos/${id}/confirmar-entrega`, { method: "PATCH" }),
};

// Troca e devolução (RF0040–RF0044)
const TrocaApi = {
  solicitar: (clienteId, pedidoId, payload) => apiRequest(`/${clienteId}/pedidos/${pedidoId}/trocas`, json("POST", payload)),
  doCliente: (clienteId) => apiRequest(`/${clienteId}/trocas`),
  listar: (status) => apiRequestUrl(`/api/trocas${status ? `?status=${status}` : ""}`),
  autorizar: (id) => apiRequestUrl(`/api/trocas/${id}/autorizar`, { method: "PATCH" }),
  confirmarRecebimento: (id, retornarEstoque) =>
    apiRequestUrl(`/api/trocas/${id}/confirmar-recebimento`, json("PATCH", { retornarEstoque })),
};

// Notificações do cliente (RNF0046)
const NotificacaoApi = {
  listar: (clienteId) => apiRequest(`/${clienteId}/notificacoes`),
  marcarComoLidas: (clienteId) => apiRequest(`/${clienteId}/notificacoes/lidas`, { method: "PATCH" }),
};

// RF0036 / RF0037
const CupomApi = {
  listar: () => apiRequestUrl("/api/cupons"),
  cadastrar: (payload) => apiRequestUrl("/api/cupons", json("POST", payload)),
  trocaDoCliente: (clienteId) => apiRequest(`/${clienteId}/cupons`),
  validar: (clienteId, codigos) => apiRequest(`/${clienteId}/cupons/validar`, json("POST", codigos)),
};

// RN0044 — prazo de bloqueio do carrinho
const ParametroApi = {
  listar: () => apiRequestUrl("/api/parametros"),
  alterar: (chave, valor) => apiRequestUrl(`/api/parametros/${chave}`, json("PUT", { valor })),
};

// RF0055 / RNF0043 — análise do histórico de vendas por categoria (somente administrador)
const AnaliseApi = {
  categorias: () => apiRequestUrl("/api/analises/categorias"),
  vendasPorCategoria: (inicio, fim, categorias, criterio) => {
    const params = new URLSearchParams({ inicio, fim });
    categorias.forEach((c) => params.append("categorias", c));
    if (criterio) params.set("criterio", criterio);
    return apiRequestUrl(`/api/analises/vendas-por-categoria?${params}`);
  },
  // RF0058 — exportação dos dados do gráfico em planilha (CSV aberto pelo Excel)
  planilha: async (inicio, fim, categorias, criterio) => {
    const params = new URLSearchParams({ inicio, fim });
    categorias.forEach((c) => params.append("categorias", c));
    if (criterio) params.set("criterio", criterio);
    const resp = await fetch(`/api/analises/vendas-por-categoria/planilha?${params}`, { headers: { "X-Perfil": perfilAtual() } });
    if (!resp.ok) {
      const data = await resp.json().catch(() => null);
      const erro = new Error((data && data.mensagem) || "Não foi possível exportar a planilha.");
      erro.codigoRegra = data && data.codigoRegra;
      erro.detalhes = (data && data.detalhes) || [];
      throw erro;
    }
    const nome = (resp.headers.get("Content-Disposition") || "").match(/filename="?([^";]+)"?/);
    return { blob: await resp.blob(), nome: nome ? nome[1] : "vendas-por-categoria.csv" };
  },
};

// RNF0044 — assistente de recomendação com IA (perfil cliente)
const AssistenteApi = {
  status: () => apiRequestUrl("/api/assistente/status"),
  opcoes: () => apiRequestUrl("/api/assistente/opcoes"),
  preferencias: (clienteId) => apiRequestUrl(`/api/clientes/${clienteId}/preferencias`),
  salvarPreferencias: (clienteId, dados) => apiRequestUrl(`/api/clientes/${clienteId}/preferencias`, json("PUT", dados)),
  enviar: (clienteId, conversaId, mensagem) =>
    apiRequestUrl(`/api/clientes/${clienteId}/assistente/mensagens`, json("POST", { conversaId, mensagem })),
  avaliar: (mensagemId, avaliacao) => apiRequestUrl(`/api/assistente/mensagens/${mensagemId}/avaliacao`, json("PUT", { avaliacao })),
  avaliacoes: (clienteId) => apiRequestUrl(`/api/clientes/${clienteId}/assistente/avaliacoes`),
  // pontuação por preferências, histórico e vendas (sem chamar a IA): usada na seção "Recomendados para você" da Loja
  recomendacoes: (clienteId, quantidade = 4) =>
    apiRequestUrl(`/api/clientes/${clienteId}/assistente/recomendacoes?quantidade=${quantidade}`),
};

// RNF0044 (item 3) — treinamento do modelo (administrador)
const IaApi = {
  status: () => apiRequestUrl("/api/ia/status"),
  treinamentos: () => apiRequestUrl("/api/ia/treinamentos"),
  treinar: () => apiRequestUrl("/api/ia/treinamentos", { method: "POST" }),
  dataset: () => apiRequestUrl("/api/ia/dataset"),
  feedbacks: () => apiRequestUrl("/api/ia/feedbacks"),
  arquivoDataset: async () => {
    const resp = await fetch("/api/ia/dataset/arquivo", { headers: { "X-Perfil": perfilAtual() } });
    if (!resp.ok) throw new Error("Não foi possível baixar o dataset.");
    return resp.blob();
  },
};

// RNF0012 — log de auditoria (fora do prefixo /api/clientes)
const AuditoriaApi = {
  listar: async () => {
    const resp = await fetch("/api/auditoria", { headers: { "Content-Type": "application/json" } });
    if (!resp.ok) throw new Error("Erro ao carregar auditoria.");
    return resp.json();
  },
};
