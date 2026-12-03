# Nexus — Clientes e Vendas (backend + frontend + testes automatizados)

Os módulos do Nexus, com testes automatizados em Cypress (pela tela e pela
API) cobrindo os RF/RN/RNF do DRS — o projeto não usa JUnit:

- **Gestão de clientes** — cadastrar, consultar, alterar e inativar
  clientes, mais endereços (RF0026), cartões de crédito (RF0027), troca de
  senha (RF0028) e consulta de transações (RF0025).
- **Fluxo de vendas, de ponta a ponta** — carrinho com bloqueio temporário,
  compra e pagamento (cartões e cupons), validação automática do pagamento
  (APROVADA/REPROVADA), despacho, entrega e o ciclo completo da troca
  (solicitação, autorização com notificação, recebimento, cupom de troca e
  reentrada no estoque).
- **Cadastro de jogos, precificação e estoque** — cadastrar, consultar,
  alterar, inativar e ativar jogos (RF0011–RF0016), preço pelo grupo de
  precificação (RN0013/RN0014), entrada em estoque com fornecedor e custo
  (RF0051/RF0052) e inativação automática (RF0013), com o perfil **Gerente de
  vendas** para vender abaixo da margem com justificativa.
- **Análise de vendas** — histórico de vendas por período comparando
  categorias de produtos em um gráfico de linhas (RF0055 / RNF0043), com
  exportação em planilha (RF0058), para o administrador e o gerente de vendas.
- **Assistente de recomendação com IA** — chat com IA generativa local
  (Qwen2.5 1.5B no Ollama, com ajuste fino LoRA) que recomenda jogos pelo
  histórico, gosto, plataforma e orçamento do cliente (RNF0044).

## Documentação da entrega final

| Artefato | Arquivo |
|---|---|
| Apresentação (protótipos, telas, kanban, checklist do DRS, testes com os prints das execuções e resumos) | [docs/Nexus_Apresentacao_Final.pptx](docs/Nexus_Apresentacao_Final.pptx) |
| Documento de Visão do Projeto, versão 2.0 | [docs/DVP_Nexus_v2.docx](docs/DVP_Nexus_v2.docx) |
| Especificação de casos de uso (CDU01 a CDU11) | [docs/Casos_de_Uso_Nexus.docx](docs/Casos_de_Uso_Nexus.docx) |
| Plano e casos de teste, versão 2.0 (CT001 a CT067 e matriz) | [docs/Casos_de_Teste_Nexus.docx](docs/Casos_de_Teste_Nexus.docx) |
| Estimativa e situação final das atividades | [docs/Estimativa_Nexus.xlsx](docs/Estimativa_Nexus.xlsx) |
| Ambiente, banco de dados e deploy (passo a passo) | [INSTALACAO.md](INSTALACAO.md) |
| Scripts do banco (criação e carga da apresentação) | [banco-de-dados/](banco-de-dados/) |

## Estrutura

```
nexus-crud/
├── backend/                     # Spring Boot (Java 21)
│   ├── pom.xml
│   └── src/main/java/com/games/
│       ├── cliente/
│       │   ├── NexusClienteApplication.java    # ponto de entrada (sobe os módulos de Cliente e Vendas)
│       │   ├── domain/
│       │   │   ├── entity/                     # Cliente, Endereco, Cartao, LogTransacao (entidades JPA)
│       │   │   └── enums/                      # GeneroCliente, StatusCliente, TipoEndereco, Bandeira
│       │   ├── application/
│       │   │   ├── service/                    # ClienteService, EnderecoService, CartaoService, AuditoriaService
│       │   │   ├── validation/                 # CpfValidator, SenhaValidator
│       │   │   └── exception/                  # RegraNegocioException, RecursoNaoEncontradoException, ClienteNaoEncontradoException
│       │   └── adapter/
│       │       ├── in/web/
│       │       │   ├── controller/             # ClienteController, EnderecoController, CartaoController, AuditoriaController
│       │       │   ├── handler/                # GlobalExceptionHandler (erros → resposta HTTP com o código da regra)
│       │       │   └── dto/request/ e dto/response/
│       │       └── out/persistence/
│       │           └── repository/             # ClienteRepository, EnderecoRepository, CartaoRepository, LogTransacaoRepository
│       └── vendas/
│           ├── domain/
│           │   ├── entity/                     # Jogo, GrupoPrecificacao, EntradaEstoque, SituacaoJogo, Carrinho, CarrinhoItem, Pedido, PedidoItem, PagamentoCartao, PedidoCupom, Cupom, EnderecoEntrega, ParametroSistema, Troca, TrocaItem, Notificacao
│           │   └── enums/                      # StatusPedido, StatusTroca, TipoTroca, TipoCupom, SituacaoItemCarrinho, PerfilUsuario, CategoriaInativacao, CategoriaAtivacao
│           ├── application/
│           │   ├── service/                    # CarrinhoService, PedidoService, TrocaService, NotificacaoService, CupomService, JogoService, GrupoPrecificacaoService, EntradaEstoqueService, InativacaoAutomaticaService, EstoqueService, FreteService, ParametroService, AnaliseVendasService
│           │   ├── event/                      # CompraFinalizadaEvent
│           │   ├── listener/                   # ValidacaoAutomaticaPagamento (validação automática do pagamento)
│           │   └── gateway/                    # OperadoraCartaoSimulada (operadora de cartão simulada)
│           ├── adapter/
│           │   ├── in/web/
│           │   │   ├── controller/             # CarrinhoController, PedidoController, TrocaController, NotificacaoController, CupomController, JogoController, GrupoPrecificacaoController, ParametroController, AnaliseVendasController
│           │   │   ├── interceptor/            # PerfilAdministradorInterceptor + @SomenteAdministrador (rotas do administrador e do gerente de vendas)
│           │   │   └── dto/request/ e dto/response/
│           │   └── out/persistence/
│           │       └── repository/             # repositórios Spring Data JPA
│           └── config/                         # CargaInicialDominio (RNF0013, grupos de precificação), CompletarCadastroJogos, CargaHistoricoVendas (massa de dados da análise), WebConfig
│       └── recomendacao/                       # assistente de recomendação com IA generativa (RNF0044)
│           ├── domain/
│           │   ├── entity/                     # PreferenciaCliente, MensagemAssistente, TreinamentoModelo
│           │   └── enums/                      # AvaliacaoResposta, StatusTreinamento
│           ├── application/
│           │   ├── service/                    # AssistenteService, PreferenciaService, PerfilRecomendacaoService, RedacaoRespostas, DatasetTreinamentoService, TreinamentoService
│           │   └── gateway/                    # IaGenerativa (porta: conversa, dataset e ajuste fino)
│           ├── adapter/
│           │   ├── in/web/
│           │   │   ├── controller/             # AssistenteController (cliente), TreinamentoIaController (administrador)
│           │   │   ├── interceptor/            # PerfilClienteInterceptor (o chat é do perfil cliente)
│           │   │   └── dto/request/ e dto/response/
│           │   └── out/
│           │       ├── ia/                     # OllamaLocal (padrão, gratuito) e VertexAiGemini + CredencialGoogle (alternativa paga)
│           │       └── persistence/repository/
│           └── config/                         # CargaAssistente (massa de dados), RecomendacaoWebConfig
│       resources/                              # application.properties, static/ (frontend)
├── ia-local/                    # IA local: treinar_lora.py (ajuste fino LoRA), baixar_modelo.py, instalar_modelo_ajustado.ps1, requirements.txt
├── banco-de-dados/              # 01_criacao_tabelas.sql e 02_carga_dados.sql (banco da apresentação)
├── docs/                        # artefatos da entrega final (apresentação, DVP, casos de uso, casos de teste, estimativa)
├── INSTALACAO.md                # ambiente, banco de dados, testes e deploy
├── cypress/
│   ├── e2e/cliente-crud.cy.js          # suíte do módulo de clientes (37 testes)
│   ├── e2e/pedido-caminho-feliz.cy.js  # criação de pedido — suíte da fase anterior (23 testes)
│   ├── e2e/venda-ponta-a-ponta.cy.js   # venda do carrinho ao fechamento da troca — roteiro mínimo 1–11 e segurança (30 testes)
│   ├── e2e/analise-vendas.cy.js        # análise de vendas por categoria — roteiro mínimo 1–8 (11 testes)
│   ├── e2e/assistente-ia.cy.js         # chatbot de recomendação com IA (RNF0044) (24 testes)
│   ├── e2e/cadastro-jogos.cy.js        # jogos, precificação, estoque, perfil gerente, loja e itens finais da análise (27 testes)
│   ├── e2e/regras-negocio.cy.js        # regras de negócio pela API: cliente, conferência da IA, preço, jogos, estoque e inativação automática (39 testes)
│   └── support/                        # cpf-generator.js e vendas-helpers.js (pré-condições e ações comuns)
├── cypress.config.js
└── package.json
```

## Como executar

### 1. Backend

```bash
cd backend
mvn spring-boot:run
```

### 2. Testes automatizados de interface (Cypress)

Com o backend rodando em outro terminal (o frontend é servido pelo próprio Spring Boot):

```bash
npm install
npx cypress open     # modo interativo, bom para a apresentação ao vivo
# ou
npx cypress run      # modo headless, roda todas as suítes
npx cypress run --spec cypress/e2e/cadastro-jogos.cy.js         # só jogos, precificação e estoque
npx cypress run --spec cypress/e2e/regras-negocio.cy.js         # só as regras de negócio (cliente, IA, preço, jogos, estoque)
npx cypress run --env prints=1   # fotografa a janela do Cypress no fim de cada cenário (cypress/screenshots)
npx cypress run --spec cypress/e2e/assistente-ia.cy.js          # só o assistente com IA (apresentação)
npx cypress run --spec cypress/e2e/analise-vendas.cy.js         # só a análise de vendas
npx cypress run --spec cypress/e2e/venda-ponta-a-ponta.cy.js    # só a venda de ponta a ponta
npx cypress run --spec cypress/e2e/pedido-caminho-feliz.cy.js   # só a criação de pedido (fase anterior)
```

Rode **uma única instância** do backend: com `ddl-auto=create-drop`, uma
segunda instância apontando para o mesmo banco apaga as tabelas da primeira.

**Velocidade dos testes.** Para a apresentação, os testes rodam com uma pausa
de 200 ms após cada clique, seleção, marcação ou digitação, e digitam mais
devagar (`cypress/support/e2e.js`). Para mudar:

```bash
npx cypress open --env lentidao=1000   # ainda mais lento
npx cypress run --env lentidao=0       # sem pausas (rápido, para conferir tudo de uma vez)
```

O valor padrão fica em `cypress.config.js` (`env.lentidao`).

Na interface, a aba **Loja** é a visão do cliente (escolha o cliente
comprando no topo, já que o módulo não tem login): carrinho, compra,
minhas compras (com "Solicitar troca"), minhas trocas, meus cupons de troca
e notificações. A aba **Gestão de vendas** é a visão do administrador:
compras (despachar e confirmar entrega), pedidos de troca (autorizar e
confirmar recebimento), estoque, cupons e parâmetros. A validação do
pagamento não tem botão: é feita pelo sistema, e as telas se atualizam
sozinhas enquanto há compra EM PROCESSAMENTO. As abas **Jogos** e **Análise de
vendas** aparecem com o perfil **Administrador** ou **Gerente de vendas**,
escolhido no canto superior direito. Na **Loja**, o cliente busca no catálogo
(título, desenvolvedora ou distribuidora, com filtros de categoria e
plataforma), vê os jogos recomendados pelas preferências dele e abre os
detalhes de cada jogo.

## Rastreabilidade — Clientes (`cliente-crud.cy.js`)

| RF/RN/RNF | Regra | Endpoint | Teste Cypress |
|---|---|---|---|
| RF0021 / RN0026 | Cadastro com campos obrigatórios (gênero, nome, data de nascimento, CPF, telefone, e-mail, senha, endereço residencial) | `POST /api/clientes` | "deve cadastrar um cliente com todos os campos obrigatórios válidos" |
| RN0026 | Nome obrigatório | `POST /api/clientes` | "não deve cadastrar cliente sem o nome" |
| RN0026 | Endereço residencial obrigatório (CEP) | `POST /api/clientes` | "não deve cadastrar cliente sem endereço residencial (CEP obrigatório)" |
| RN0026 | CPF e data de nascimento obrigatórios | `POST /api/clientes` | "não deve cadastrar cliente sem CPF e Data de Nascimento" |
| RN0026 | Telefone (tipo + DDD + número, campos separados) e e-mail obrigatórios | `POST /api/clientes` | "não deve cadastrar cliente sem telefone e e-mail" |
| RNF0031 | Senha forte | `POST /api/clientes`, `PATCH /api/clientes/{id}/senha` | "não deve cadastrar com senha fraca" / "não deve alterar para uma nova senha fraca" |
| RNF0032 | Confirmação de senha | `POST /api/clientes` | "não deve cadastrar quando a confirmação diverge" |
| RNF0033 | Senha criptografada (nunca em texto puro) | `POST /api/clientes` | `regras-negocio.cy.js`: "cadastra com dados válidos ... e a senha guardada com hash" (a senha não aparece na API nem no log, e só a senha certa é aceita na troca) |
| RNF0035 | Código único de cliente | `POST /api/clientes` | `regras-negocio.cy.js`: o código devolvido começa com `CLI-` |
| — | CPF inválido / duplicado | `POST /api/clientes` | "não deve cadastrar com CPF inválido" / "...com o mesmo CPF" |
| RF0024 | Consulta com filtros combinados/isolados por nome, CPF, e-mail, código do cliente e status | `GET /api/clientes` | "deve listar" / "por nome" / "por CPF" / "pelo código do cliente" / "combinar filtros (nome + status)" |
| RF0022 | Alterar dados cadastrais (nome, telefone, e-mail, endereço) | `PUT /api/clientes/{id}` | "deve alterar nome, telefone, e-mail e endereço" |
| RF0028 | Alterar senha isoladamente, sem tocar nos demais dados | `PATCH /api/clientes/{id}/senha` | "deve alterar a senha do cliente com sucesso" / "senha atual incorreta" |
| RF0023 | Inativar cliente | `PATCH /api/clientes/{id}/inativar` | "deve inativar um cliente ativo" |
| RN — | Não permitir inativar um cliente já inativo | `PATCH /api/clientes/{id}/inativar` | "não deve permitir inativar um cliente que já está inativo" |
| — | Distinção inativação × exclusão (registro continua existindo e consultável) | `PATCH /api/clientes/{id}/inativar` | "a inativação NÃO deve excluir o cliente" |
| RF0026 | Cadastrar endereço (múltiplos, cobrança/entrega/ambos, apelido de identificação) | `POST /api/clientes/{id}/enderecos` | "deve adicionar um endereço de cobrança ao cliente" |
| RN0023 | Tipo do endereço obrigatório | `POST /api/clientes/{id}/enderecos` | "não deve adicionar endereço sem o tipo selecionado" |
| RF0026 / RN0023 | Apelido (frase curta de identificação) obrigatório | `POST /api/clientes/{id}/enderecos` | "não deve adicionar endereço sem a frase curta de identificação" |
| RN0023 | Logradouro, número, bairro e cidade obrigatórios | `POST /api/clientes/{id}/enderecos` | "não deve adicionar endereço faltando logradouro, número, bairro ou cidade" |
| RN0021 | Não remover o único endereço de cobrança | `DELETE /api/clientes/{id}/enderecos/{id}` | "não deve permitir remover o único endereço de cobrança" |
| RN0022 | Não remover o único endereço de entrega | `DELETE /api/clientes/{id}/enderecos/{id}` | "não deve permitir remover o único endereço de entrega" |
| RN0021 / RN0022 | Remover endereço quando não é o último do seu tipo | `DELETE /api/clientes/{id}/enderecos/{id}` | "deve remover um endereço quando não é o último do seu tipo" |
| RNF0034 | Alteração isolada de **endereço**, sem editar os demais dados do cliente | `PUT /api/clientes/{id}/enderecos/{id}` | citado no javadoc de `Endereco.atualizar()` |
| RF0027 / RN0024 | Cadastrar cartão (número, nome impresso, bandeira, código de segurança) | `POST /api/clientes/{id}/cartoes` | "deve adicionar um cartão e exibir o número mascarado" |
| RN0024 | Campos obrigatórios do cartão (nome impresso, código de segurança) | `POST /api/clientes/{id}/cartoes` | "não deve adicionar cartão faltando dados obrigatórios (Nome Impresso e CVV)" |
| RN0025 | Bandeira deve ser uma das aceitas pelo sistema | `POST /api/clientes/{id}/cartoes` | "não deve adicionar cartão com bandeira em branco ou não permitida" |
| RF0027 | Primeiro cartão cadastrado é automaticamente o preferencial | `POST /api/clientes/{id}/cartoes` | "o primeiro cartão cadastrado deve ser automaticamente o preferencial" |
| RF0027 | Troca de cartão preferencial | `PATCH /api/clientes/{id}/cartoes/{id}/preferencial` | "deve trocar o cartão preferencial, desmarcando o anterior" |
| RF0027 | Remover cartão | `DELETE /api/clientes/{id}/cartoes/{id}` | "deve remover um cartão" |
| RF0027 | Promoção automática ao remover o preferencial | `DELETE /api/clientes/{id}/cartoes/{id}` | "ao remover o cartão preferencial, outro cartão restante deve assumir o posto" |
| RNF0011 | Consultas respondidas em até 1s | `GET /api/clientes` | não medido em teste automatizado; ver índices em `nome`/`status` (Cliente) e `cliente_id` (Endereco/Cartao) em `@Table(indexes = ...)` |
| RNF0012 | Log de auditoria (data, hora, usuário, dado alterado) em toda inserção/alteração | `GET /api/auditoria` | "deve registrar no log de auditoria o cadastro de um novo cliente" / "...a inativação de um cliente" |
| RF0025 | Consulta das transações realizadas pelo cliente | `GET /api/clientes/{id}/pedidos` | *(venda-ponta-a-ponta)* "a consulta de clientes exibe as transações realizadas pelo cliente" |
| RN0027 | Ranking numérico pelo perfil de compra | validação automática do pagamento (`ValidacaoAutomaticaPagamento`) | *(venda-ponta-a-ponta)* "o ranking do cliente é atualizado pela compra aprovada" |

## Criação de pedido — caminho feliz (`pedido-caminho-feliz.cy.js`)

Suíte da fase anterior (criação de pedido), na **numeração do DRS**.
Escopo: RF0031–RF0038, RN0023–RN0025, RN0031, RN0033–RN0036, RNF0011 e
RNF0012. Como agora o pagamento é validado automaticamente logo após a
finalização, o status EM PROCESSAMENTO é conferido no retorno da
finalização e no log de auditoria.

### Roteiro mínimo da apresentação → teste

| Roteiro | Teste Cypress |
|---|---|
| 1. Mais de um item no carrinho e alteração da quantidade | "deve incluir mais de um jogo no carrinho, definindo a quantidade na adição e alterando-a na visualização" |
| 2. Compra com endereço e cartão previamente cadastrados | "deve finalizar uma compra com endereço e cartão previamente cadastrados" |
| 3. Novo endereço e novo cartão incorporados ao perfil | "deve finalizar com novo endereço e novo cartão cadastrados durante a compra e incorporá-los ao perfil" |
| 4. Mais de um cartão respeitando o mínimo | "deve pagar com mais de um cartão de crédito, com no mínimo R$ 10,00 em cada" |
| 5. Cartão e cupons, inclusive cartão abaixo de R$ 10,00 | "deve pagar com cartão de crédito e cupom promocional" / "deve combinar cupons de troca e promocional com cartão, aceitando menos de R$ 10,00 no cartão" |
| 6. Cupons acima do valor, com emissão de cupom de troca | "deve emitir um cupom de troca com a diferença quando os cupons superam o valor da compra" |
| 7. Pedido registrado EM PROCESSAMENTO | "o pedido finalizado é registrado com status EM PROCESSAMENTO e o carrinho é esvaziado" |

### Rastreabilidade RF/RN/RNF → teste

| RF/RN/RNF | Regra | Endpoint | Teste Cypress |
|---|---|---|---|
| RF0031 / RF0032 | Vários itens no carrinho; quantidade definida na adição e alterada na visualização | `POST` / `PUT /api/clientes/{id}/carrinho/itens` | "deve incluir mais de um jogo no carrinho…" |
| RF0031 | Excluir item mantendo os demais | `DELETE /api/clientes/{id}/carrinho/itens/{itemId}` | "deve excluir um item do carrinho mantendo os demais" |
| RN0031 | Não adicionar acima do disponível, não alterar para acima do disponível, não adicionar item indisponível | `POST` / `PUT /api/clientes/{id}/carrinho/itens` | os três testes "RN0031 — …" |
| RF0033 / RF0035 / RF0036 / RF0038 | Compra iniciada no carrinho, com endereço e cartão já cadastrados | `POST /api/clientes/{id}/pedidos` | "deve finalizar uma compra com endereço e cartão previamente cadastrados" |
| RF0035 / RF0036 | Novo endereço e novo cartão na compra, incorporados ao perfil | `POST /api/clientes/{id}/pedidos` | "deve finalizar com novo endereço e novo cartão…" |
| RN0023 | Composição obrigatória do novo endereço | `POST /api/clientes/{id}/pedidos` | "não deve finalizar com um novo endereço sem os campos obrigatórios" |
| RN0024 | Composição obrigatória do novo cartão | `POST /api/clientes/{id}/pedidos` | "não deve finalizar com um novo cartão sem nome impresso e código de segurança" |
| RN0025 | Novo cartão só com bandeira registrada | `POST /api/clientes/{id}/pedidos` | "o novo cartão só aceita bandeiras registradas no sistema" |
| RF0034 | Frete pelos itens (peso) e pelo endereço (UF) | `POST /api/clientes/{id}/carrinho/frete` | os dois testes "RF0034 — …" |
| RN0034 | Mais de um cartão, mínimo de R$ 10,00 por cartão | `POST /api/clientes/{id}/pedidos` | "deve pagar com mais de um cartão…" / "não deve aceitar um cartão com valor abaixo de R$ 10,00…" |
| RF0036 | Valores dos cartões fecham o valor a pagar | `POST /api/clientes/{id}/pedidos` | "não deve finalizar quando a soma dos cartões difere do valor a pagar" |
| RF0037 | Cartão + cupom promocional | `POST /api/clientes/{id}/pedidos` | "deve pagar com cartão de crédito e cupom promocional" |
| RF0037 / RN0035 | Cupons de troca e promocional + cartão abaixo de R$ 10,00 (valor máximo dos cupons primeiro) | `POST /api/clientes/{id}/pedidos` | "deve combinar cupons de troca e promocional com cartão…" |
| RN0033 | Apenas um cupom promocional por compra | `POST /api/clientes/{id}/cupons/validar` | "não deve permitir mais de um cupom promocional na mesma compra" |
| RN0036 | Emissão de cupom de troca com a diferença, na finalização | `POST /api/clientes/{id}/pedidos` | "deve emitir um cupom de troca com a diferença…" |
| RN0036 | Cupons desnecessários recusados | `POST /api/clientes/{id}/pedidos` | "não deve permitir o uso de cupons desnecessários" |
| RF0038 | Pedido registrado EM PROCESSAMENTO, carrinho esvaziado | `POST /api/clientes/{id}/pedidos` | "o pedido finalizado é registrado com status EM PROCESSAMENTO…" |
| RNF0011 | Consultas do fluxo respondem em até 1 segundo | catálogo, carrinho, endereços, cartões, cupons, frete, clientes, pedidos | "as consultas usadas na criação do pedido respondem em no máximo 1 segundo" |
| RNF0012 | Escritas do fluxo (carrinho, endereço, cartão, pedido) no log | `GET /api/auditoria` | "as operações de escrita da compra são registradas no log de auditoria" |

## Venda ponta a ponta — do carrinho ao fechamento da troca (`venda-ponta-a-ponta.cy.js`)

Suíte da apresentação desta atividade. Os nomes dos testes e as tabelas
abaixo usam a **numeração da atividade**.

### Numeração da atividade × DRS

O enunciado desta atividade numera alguns requisitos de forma diferente
do DRS (a fase anterior seguiu o DRS). Os códigos de regra retornados pela
API e os nomes dos testes desta suíte seguem a atividade; a correspondência é:

| Atividade | DRS | Requisito |
|---|---|---|
| RF0036 | RF0036 + RF0037 | Forma de pagamento: cartões, cupons de troca, cupom promocional ou combinação |
| RF0037 | RF0038 | Finalização da compra (status EM PROCESSAMENTO) |
| RF0038 | RF0039 | Despacho (APROVADA → EM TRANSPORTE) |
| RF0039 | RF0040 | Confirmação da entrega (EM TRANSPORTE → ENTREGUE) |
| RF0040 | RF0041 | Solicitação de troca |
| RF0041 | RF0042 | Autorização da troca |
| RF0042 | RF0043 | Visualização dos pedidos de troca |
| RF0043 | RF0044 | Confirmação do recebimento dos itens da troca |
| RF0044 | RF0045 | Geração do cupom de troca |
| RNF0045 | RN0045 | Ao desbloquear, retirar do carrinho todos os itens do mesmo produto |
| RNF0046 | RN0046 | Notificação ao cliente quando a troca é autorizada |

> Vale confirmar com o professor qual numeração deve aparecer na apresentação.

### Roteiro mínimo de demonstração → teste

| Roteiro | Teste Cypress |
|---|---|
| 1. Compra aprovada com um cartão | "a compra nasce EM PROCESSAMENTO, o sistema valida o pagamento, aprova e dá baixa no estoque" |
| 2. Dois ou mais cartões, tentativa abaixo de R$ 10,00 bloqueada | "bloqueia valor abaixo de R$ 10,00 em um dos cartões e aprova a compra com no mínimo R$ 10,00 em cada" |
| 3. Cupom promocional e cartão com menos de R$ 10,00 (permitido) | "com cupom promocional, o único cartão pode pagar menos de R$ 10,00" |
| 4. Cupons de troca acima do valor da compra, com cupom da diferença | "a compra paga com cupons de troca de valor superior gera um cupom de troca com a diferença" |
| 5. Compra REPROVADA, itens desbloqueados e sem baixa de estoque | "a compra recusada pela operadora fica REPROVADA, os itens são desbloqueados e o estoque não sofre baixa" |
| 6. Expiração do bloqueio, remoção dos itens e botão de compra desativado | "ao expirar o bloqueio, os itens saem do carrinho, aparecem como removidos e a compra fica desabilitada" |
| 7. Administrador: APROVADA → EM TRANSPORTE → ENTREGUE | "o administrador despacha a compra APROVADA (EM TRANSPORTE) e confirma a entrega (ENTREGUE)" |
| 8. Troca de pedido que não está ENTREGUE (bloqueada) | "bloqueia a solicitação de troca de um pedido que não está ENTREGUE" |
| 9. Troca de um item e troca da compra inteira | "o cliente solicita a troca de um item de um pedido ENTREGUE" / "o cliente solicita a troca da compra inteira e o pedido passa a EM TROCA" |
| 10. Fluxo da troca: solicitação, visualização, autorização com notificação, recebimento, cupom e reentrada | "solicitação, visualização, autorização com notificação, recebimento, cupom e reentrada no estoque" |
| 11. Uso do cupom de troca gerado em nova compra | "o cupom gerado pela troca é usado como pagamento em uma nova compra" |

### Ciclo de vida dos status

| De → para | Quem executa | Requisito | Onde |
|---|---|---|---|
| Compra finalizada → EM PROCESSAMENTO | Sistema | RF0037 | `POST /api/clientes/{id}/pedidos` |
| EM PROCESSAMENTO → APROVADA / REPROVADA | Sistema (validação automática) | RN0037 / RN0038 | `ValidacaoAutomaticaPagamento` → `PedidoService.validarPagamento` |
| APROVADA → EM TRANSPORTE | Administrador | RF0038 / RN0039 | `PATCH /api/pedidos/{id}/despachar` |
| EM TRANSPORTE → ENTREGUE | Administrador | RF0039 / RN0040 | `PATCH /api/pedidos/{id}/confirmar-entrega` |
| ENTREGUE → EM TROCA | Cliente solicita, sistema registra | RF0040 / RN0041 / RN0043 | `POST /api/clientes/{id}/pedidos/{pedidoId}/trocas` |
| EM TROCA → TROCA AUTORIZADA | Administrador | RF0041 (+ notificação RNF0046) | `PATCH /api/trocas/{id}/autorizar` |
| TROCA AUTORIZADA → TROCADO | Administrador confirma o recebimento | RF0043 / RN0042 (+ cupom RF0044, reentrada RF0054) | `PATCH /api/trocas/{id}/confirmar-recebimento` |

### Rastreabilidade RF/RN/RNF → teste

| RF/RN/RNF | Regra | Teste Cypress |
|---|---|---|
| RF0031 / RF0032 / RN0031 | Adicionar e alterar itens do carrinho validando o estoque | suíte `pedido-caminho-feliz.cy.js` (Roteiro 1) |
| RN0044 | Bloqueio temporário com prazo parametrizado, contado a partir do último item; bloqueio para os demais clientes; aviso a 5 minutos | Roteiro 6: "itens no carrinho de um cliente ficam bloqueados…" / "avisa o cliente quando faltam 5 minutos…" |
| RNF0045 / RNF0042 | Ao desbloquear, todos os itens do produto saem do carrinho; itens removidos exibidos, compra desabilitada e itens devolvidos ao carrinho | Roteiro 6: "ao expirar o bloqueio…" |
| RF0033 / RF0034 / RF0035 | Compra a partir do carrinho, frete e endereço | Roteiros 1–4 e suíte `pedido-caminho-feliz.cy.js` |
| RF0036 / RN0034 | Um ou mais cartões, mínimo de R$ 10,00 por cartão | Roteiro 2 |
| RN0033 | Apenas um cupom promocional por compra | "não permite mais de um cupom promocional na mesma compra" |
| RN0035 | Valor máximo dos cupons; cartão abaixo de R$ 10,00 só nesse caso | Roteiro 3 |
| RN0036 | Cupom de troca com a diferença; cupons desnecessários recusados | Roteiro 4 (dois testes) |
| RN0032 | Revalidação do estoque entre o carrinho e a finalização | os dois testes "RN0032 — …" |
| RF0037 | Compra registrada EM PROCESSAMENTO | Roteiro 1 (mensagem e log) |
| RN0037 / RN0038 | Validação automática (cupons e operadora) → APROVADA ou REPROVADA | Roteiros 1 e 5; "não aceita cupom vencido nem cupom inexistente" |
| RF0053 / RN0028 | Baixa no estoque só na aprovação; itens de compra reprovada desbloqueados | Roteiros 1 e 5 |
| RF0038 / RN0039 | Despacho somente de compras APROVADAS | Roteiro 7 (dois testes) |
| RF0039 / RN0040 | Entrega somente de compras EM TRANSPORTE | Roteiro 7 (dois testes) |
| RN0043 | Troca somente de pedidos ENTREGUE | Roteiro 8 |
| RF0040 / RN0041 | Troca de um item ou da compra inteira; limite pela quantidade comprada | Roteiro 9 (três testes) |
| RF0042 | Administrador visualiza os pedidos de troca EM TROCA | Roteiro 10 |
| RF0041 / RNF0046 | Autorização da troca e notificação ao cliente | Roteiro 10 |
| RF0043 / RN0042 | Confirmação do recebimento → TROCADO (só depois da autorização) | Roteiro 10 (três testes) |
| RF0044 | Cupom de troca gerado no recebimento, consultado e usado em nova compra | Roteiros 10 e 11 |
| RF0054 | Reentrada dos itens trocados no estoque (opcional, indicada pelo administrador) | Roteiro 10 |
| RF0025 / RN0027 | Transações e ranking do cliente | "a consulta de clientes exibe as transações…" / "o ranking do cliente é atualizado pela compra aprovada…" |
| RNF0011 | Consultas do pós-venda em até 1 segundo | "as consultas do pós-venda … respondem em no máximo 1 segundo" |
| RNF0012 | Mudanças de status, troca, cupom e reentrada no log de auditoria | "as mudanças de status, a troca, o cupom e a reentrada no estoque são registrados no log de auditoria" |
| RNF0013 | Carga de domínio na implantação (parâmetros, jogos, cupons promocionais) | `CargaInicialDominio` roda a cada subida e só insere o que falta |

### Endpoints do pós-venda

| Método e caminho | Uso |
|---|---|
| `GET /api/pedidos?status=` · `GET /api/pedidos/{id}` | Consulta das compras (administrador) |
| `GET /api/clientes/{id}/pedidos` | Compras do cliente e seus status |
| `PATCH /api/pedidos/{id}/despachar` · `PATCH /api/pedidos/{id}/confirmar-entrega` | Despacho e entrega |
| `POST /api/clientes/{id}/pedidos/{pedidoId}/trocas` | Solicitar troca: `{ "compraInteira": true }` ou `{ "itens": [{ "pedidoItemId": 1, "quantidade": 1 }] }` |
| `GET /api/clientes/{id}/trocas` · `GET /api/trocas?status=` | Trocas do cliente · pedidos de troca (administrador) |
| `PATCH /api/trocas/{id}/autorizar` | Autorizar a troca (gera a notificação) |
| `PATCH /api/trocas/{id}/confirmar-recebimento` | Confirmar o recebimento: `{ "retornarEstoque": true }` |
| `GET /api/clientes/{id}/notificacoes` · `PATCH /api/clientes/{id}/notificacoes/lidas` | Notificações do cliente |
| `GET /api/clientes/{id}/cupons` | Cupons de troca disponíveis para o cliente |

## Análise de vendas por categoria (`analise-vendas.cy.js`)

Suíte da apresentação desta atividade: histórico de vendas por período,
comparando categorias de produtos em um gráfico de linhas.

### Critérios adotados

| Critério da atividade | Como está implementado |
|---|---|
| Comparação entre categorias | A categoria é o **gênero** do jogo (Ação, RPG, Esporte…), como no mapeamento livro → jogo. Até 8 categorias por consulta, uma linha por categoria. |
| Acesso só do administrador | O sistema não tem login: o perfil é escolhido no canto superior direito e enviado à API no cabeçalho `X-Perfil`. As rotas do administrador são marcadas com `@SomenteAdministrador` e o `PerfilAdministradorInterceptor` recusa com **403** (`ACESSO_RESTRITO`) qualquer outro perfil: análise de vendas, treinamento da IA e as ações da gestão de vendas (despachar, confirmar entrega, autorizar troca, confirmar recebimento, criar cupom, alterar parâmetro, cadastrar jogo e ajustar estoque). As abas **Análise de vendas** e **Gestão de vendas** só aparecem para o Administrador. Como não há login, o cabeçalho pode ser forjado: a checagem separa os perfis da demonstração, não substitui uma autenticação. |
| Eixo horizontal por mês/ano | Todos os meses do período aparecem, inclusive os sem vendas (valor 0), para a linha ser contínua. |
| Somente compras ENTREGUE | A consulta filtra `status = ENTREGUE`. Compras EM TRANSPORTE, APROVADA, REPROVADA, TROCADO etc. não entram. |
| Valor total em reais | Soma de preço × quantidade dos itens da categoria, pela data da compra. O frete não entra, porque não pertence a uma categoria. |

### Roteiro mínimo de demonstração → teste

| Roteiro | Teste Cypress |
|---|---|
| 1. Uma categoria em período válido, valores iguais à soma das vendas ENTREGUE da base | "os valores mensais de uma categoria são iguais à soma das vendas ENTREGUE registradas na base" |
| 2. Comparação entre duas ou mais categorias | "compara duas ou mais categorias no mesmo período, uma linha por categoria" |
| 3. Gráfico de linhas em reais por mês | "apresenta um gráfico de linhas com o eixo X por mês/ano e os valores em reais" |
| 4. Nova data de início ou de fim, novo resultado | "alterar a data de início ou de fim gera um novo resultado no gráfico" |
| 5. Compra não ENTREGUE não contabilizada | "compras com status diferente de ENTREGUE não são contabilizadas no gráfico" |
| 6. Compra que passa a ENTREGUE aparece na consulta seguinte | "a compra que passa a ENTREGUE dentro do período aparece na consulta seguinte" |
| 7. Acesso do administrador permitido, dos outros perfis negado | "o gráfico é acessível ao administrador e negado a outros perfis" |
| 8. Tempo de resposta de até 1 segundo | "a consulta do histórico responde em no máximo 1 segundo" |

### Outros requisitos do DRS atendidos

| Requisito | Como está implementado | Teste Cypress |
|---|---|---|
| RN0072 Período mínimo e máximo | O período vai de **1 a 24 meses**, contando a data de fim: 01/03 a 31/03 é um mês; 01/01/2024 a 31/12/2025, 24 meses. Fora disso, **422** com o código `RN0072`. | "aceita períodos de 1 a 24 meses e recusa os menores e os maiores" |
| RNF0045 Legenda | A legenda (cor, categoria e total) fica **abaixo** do gráfico. | "a legenda fica na parte inferior do gráfico, com a cor de cada categoria" |

Os valores esperados nos roteiros 1, 2 e 4 não são fixos no teste: são
calculados a partir das compras ENTREGUE que a API de pedidos devolve, e
comparados mês a mês com o gráfico e com a tabela. Os roteiros 5 e 6 criam
uma categoria nova só para o teste, para o resultado não depender de outras
compras.

### Massa de dados

Na subida com o banco vazio, a `CargaHistoricoVendas` cadastra a cliente
"Cliente Histórico de Vendas" e 39 compras de 7 categorias, de novembro de
2025 a novembro de 2026, nos status ENTREGUE, EM TRANSPORTE, APROVADA,
REPROVADA e TROCADO. As datas são fixas, contadas a partir do mês de
referência (`MES_REFERENCIA`, novembro de 2026), para o período pedido na
entrega final (10/11/2025 a 15/03/2026) ter vendas em todos os meses. O
script `banco-de-dados/02_carga_dados.sql` também traz pedidos de nov/2025
a nov/2026 para o banco da apresentação (ver `INSTALACAO.md`).

### Endpoints

| Método e caminho | Uso |
|---|---|
| `GET /api/analises/categorias` | Categorias disponíveis para comparar |
| `GET /api/analises/vendas-por-categoria?inicio=2026-04-01&fim=2026-10-31&categorias=RPG&categorias=Ação` | Histórico do período: os meses (eixo X) e, por categoria, o valor de cada mês e o total |

Período inválido (início depois do fim, data faltando) ou nenhuma categoria
selecionada devolvem **422** com o código `RF0055`. Período menor que 1 mês ou
maior que 24 meses devolve **422** com o código `RN0072`.

### Desempenho (RNF0011)

A soma é feita no banco, em uma única consulta agrupada por categoria e mês
(índice em `status, data_compra` do pedido). A tela mostra o tempo de cada
consulta ("Consulta respondida em X ms"), e o teste do roteiro 8 confere o
limite de 1 segundo.

## Assistente de recomendação com IA generativa (`assistente-ia.cy.js`)

Chatbot do perfil cliente (aba **Assistente IA**) que recomenda jogos de forma
personalizada, ajuda a procurar no catálogo, responde dúvidas e sugere
conteúdos relevantes (RNF0044). Cada resposta pode ser avaliada como **útil**
ou **não útil**, e esse feedback, junto com as vendas, treina o modelo por
**ajuste fino** (aba **IA — Treinamento**, perfil administrador).

### Escolha da IA generativa: Qwen2.5 1.5B Instruct, rodando local no Ollama

O critério (c) exige treinamento ou ajuste fino de verdade: não basta mandar os
dados como contexto. Também era requisito do grupo não pagar nada. Situação dos
serviços em nuvem em novembro de 2026:

| Provedor | Situação do ajuste fino |
|---|---|
| OpenAI | Não aceita mais novos usuários no ajuste fino |
| Fireworks AI | Ajuste fino gerenciado não aceita novos jobs |
| Mistral | Ajuste fino marcado como descontinuado |
| Together AI | Pago; o modelo ajustado só roda em servidor dedicado, cobrado por hora |
| Anthropic (Claude) | A API não oferece ajuste fino |
| Google Vertex AI (Gemini) | Disponível, mas pago (pede cartão) |

Por isso a escolha foi um **modelo aberto rodando na própria máquina**:
- **Modelo:** Qwen2.5 1.5B Instruct, da Alibaba, com licença Apache 2.0. É um
  modelo multilíngue que responde bem em português e é pequeno o bastante para
  treinar numa CPU comum.
- **Conversa:** o **Ollama** roda o modelo na placa de vídeo, e a resposta sai
  em poucos segundos.
- **Treinamento:** ajuste fino **LoRA** em Python (PyTorch + Hugging Face PEFT),
  na CPU, disparado pelo próprio sistema. O modelo treinado vira uma nova versão
  no Ollama.
- **Vantagens:** é de graça, funciona sem internet, os dados de vendas e de
  feedback não saem da máquina (LGPD), e o ajuste fino é real, com os pesos do
  modelo alterados.
- **Limitação:** é um modelo pequeno, então as respostas são mais simples que
  as de um modelo grande em nuvem.

O provedor fica isolado atrás da porta `IaGenerativa`. O adaptador `OllamaLocal`
é o padrão. O `VertexAiGemini` (Google, pago) continua no projeto como
alternativa e é ativado com `nexus.ia.provedor=vertex`. Trocar de provedor não
mexe nos serviços.

### Preferências do cliente (critério e)

O DRS não define como obter as preferências, então elas são **declaradas pelo
próprio cliente**, no painel "Minhas preferências" da aba do assistente:
- **O que o cliente informa:** gêneros favoritos, plataformas que joga,
  orçamento por jogo e observações livres (ex.: "jogo com meus filhos").
- **Por que perguntar:** é o jeito mais direto e transparente. Também resolve o
  cliente novo, que ainda não tem compras ("partida a frio"), e o cliente pode
  mudar quando quiser.
- **O que mais entra no perfil:** o histórico de compras efetivadas e o feedback
  do chat. Os jogos sugeridos em respostas "não úteis" perdem pontos.

### Como a personalização e o treinamento funcionam

1. **Perfil do cliente** (`PerfilRecomendacaoService`): compras efetivadas
   (APROVADA, EM TRANSPORTE, ENTREGUE), preferências declaradas e feedback.
2. **Pontuação de cada jogo** para o cliente:
   - gênero e plataforma preferidos;
   - gêneros e plataformas que ele já comprou;
   - "quem comprou X também levou Y", calculado sobre as vendas de todos os clientes;
   - orçamento e classificação indicativa;
   - penalidade para jogos de respostas marcadas como não úteis.
3. **Dataset do ajuste fino** (`DatasetTreinamentoService`, JSONL):
   - **Vendas:** para cada cliente com compras, conversas-exemplo em que o
     assistente:
     - recomenda os jogos de maior pontuação e explica o motivo (2 formas de
       pedido por cliente, 6 no total, e uma conversa de duas voltas);
     - busca por gênero e por orçamento;
     - indica jogos parecidos com o último que o cliente comprou;
     - tira uma dúvida sobre um jogo;
     - atende pedidos por estilo, ditos de jeitos diferentes (3 por cliente),
       ligando o que o cliente descreve às características dos jogos. Ex.:
       "quero um jogo em que eu possa criar as coisas e ter bastante liberdade",
       "algo para relaxar depois do trabalho", "jogo para jogar com amigos no
       sofá", "quero sentir medo". São 10 estilos (`EstilosDeJogo`);
     - recusa com educação assuntos fora de jogos (3 por cliente).
   - **Feedback:** cada resposta real avaliada como **útil** vira exemplo. As
     **não úteis** ficam de fora.
   - **Instrução de sistema:** cada linha leva a mesma instrução usada no chat
     (papel, regras, catálogo, o perfil daquele cliente e as sugestões da
     pontuação).
   - **Blocos do pedido:** quando a mensagem descreve um estilo ("quero
     construir do meu jeito") ou um valor ("tem algo até R$ 150?"), o backend
     acrescenta à instrução os jogos do catálogo com aquelas características
     ou dentro daquele valor, já filtrados pelo perfil (`EstilosDeJogo.blocoDoPedido`
     e `PerfilRecomendacaoService.blocoOrcamento`). É o mesmo bloco no chat e
     nos exemplos do treino, então o modelo aprende a recomendar a partir dele.
     Um modelo de 1,5B não cruza bem sozinho a frase do cliente com as 123
     linhas do catálogo.
   - **Plataformas:** cada jogo é vendido nas plataformas em que foi lançado de
     fato, uma versão por plataforma (ex.: Hollow Knight no PC e no Switch).
     O catálogo da instrução mostra uma linha por jogo, com todas as
     plataformas. Quem marcou plataformas no perfil só recebe recomendações
     delas (`PerfilRecomendacaoService.daPlataformaDoCliente`). Sem plataforma
     marcada, vale qualquer uma.
   - **Catálogo:** são 123 jogos em 372 versões. Cada um dos 14 gêneros tem
     pelo menos 3 jogos em cada uma das 4 plataformas (PC, Nintendo Switch,
     PlayStation 5 e Xbox Series X|S), e também pelo menos 3 de até R$ 100.
     Assim, qualquer combinação marcada no perfil tem recomendação, mesmo com
     orçamento baixo. Cada plataforma tem o seu preço (PlayStation 5 e Xbox
     iguais; PC e Switch mais baratos). Dois testes do Cypress conferem isso: a
     contagem por combinação e as 3 primeiras recomendações para cada uma das
     56 combinações (`GET /api/clientes/{id}/assistente/recomendacoes`).
   - **Orçamento:** o orçamento do perfil é o preço máximo por jogo. Acima dele
     o jogo não é recomendado (`cabeNoOrcamento`), a não ser que o cliente
     peça outro valor na mensagem ("tem algo até R$ 300?"). Se nenhum jogo do
     gênero preferido cabe, a instrução diz isso e o assistente avisa o
     cliente.
   - **Conferência da resposta** (`ConferenciaResposta`): antes de mostrar a
     resposta da IA, o backend confere cada jogo citado contra o perfil. São
     barrados jogos que o cliente já tem, acima do orçamento (ou do valor
     pedido na mensagem) e de plataformas que ele não usa. Também é barrada a
     resposta a um pedido de recomendação que não cita nenhum jogo. Nesses
     casos, a resposta é trocada pela resposta-modelo com os jogos da
     pontuação, e o campo `modelo` da mensagem registra "corrigida pela
     conferência do perfil". Buscas no catálogo ("quais jogos de terror
     vocês têm?") não passam por essa parte.
     - **Pergunta sobre um jogo** ("O Hogwarts Legacy vale a pena?"): as
       plataformas, o preço e os destaques citados têm de bater com o
       catálogo, e a resposta precisa dizer que o cliente já tem o jogo
       (quando tem) e citar a plataforma dele. Se não bater, entram os fatos
       do catálogo (`RedacaoRespostas.sobreJogo`).
     - **Assunto fora de jogos** ("qual a capital da França?"): sempre a
       recusa educada padrão. Cumprimentos e agradecimentos não contam.
     - Testes: `regras-negocio.cy.js`, cenário "Conferência da resposta da IA" (com a IA real).
   - **Gênero pedido:** "quero um jogo de corrida" acrescenta o bloco JOGOS DO
     GÊNERO PEDIDO, só com os jogos daquele gênero que respeitam plataformas,
     orçamento e o que o cliente já tem (`blocoGenero`).
   - **Continuação da conversa** (`ContinuacaoConversa`): respostas curtas como
     "sim", "não, obrigado", "o segundo" ou "quero ver somente os de PC" viram
     o pedido completo a partir da resposta anterior do assistente.
   - **Perguntas sobre a loja** (`PerguntasDoCatalogo`): mais barato, mais caro,
     mais vendidos, lançamentos, clássicos, quantidade de jogos, plataformas,
     gêneros e jogos de uma empresa são respondidos com os dados do catálogo e
     das vendas. "E de PC?" ou "e de corrida?" continuam a mesma pergunta.
   - **Pedidos fora do comum** (`PedidosIncomuns`): jogar no banho, dirigindo ou
     dormindo recebe sugestões para jogar depois; uma dúvida da vida real
     ("vale a pena comprar um carro?") é ligada a um gênero do catálogo.
4. **Ajuste fino** (`TreinamentoService` → `OllamaLocal` → `ia-local/treinar_lora.py`):
   - **Treino:** adaptador LoRA (rank 16) nas 8 últimas camadas do Qwen2.5, por
     2 épocas. A perda é calculada só nas falas do assistente.
   - **Publicação:** o adaptador é mesclado no modelo, convertido para GGUF (q8_0)
     com o conversor do llama.cpp e importado no Ollama como
     `nexus-recomendador-vN`.
   - **Duração:** a v5 levou cerca de 7h45 na CPU (150 exemplos, 2 épocas, perda
     final 0,15). Para caber nesse tempo, o catálogo da instrução mostra só os
     jogos das plataformas do cliente, com até 3 destaques cada, e cada exemplo
     fica com cerca de 4.000 tokens (o limite do script é 7.168). Um pedido de
     outra plataforma ("tem algo para Switch?") acrescenta o bloco JOGOS PARA A
     PLATAFORMA PEDIDA. O andamento (época, porcentagem,
     perda e tempo restante) aparece na aba de treinamento.
   - **Troca de modelo:** quando termina, o modelo novo responde no chat. O
     anterior continua respondendo enquanto o novo treina.
   - **Depois de reiniciar:** o banco é recriado a cada subida, mas o sistema
     reencontra o último modelo treinado no Ollama e volta a usá-lo.
5. **Personalização contínua:** cada compra efetivada e cada avaliação nova
   conta como dado novo. Com **10** dados novos, um ajuste fino começa sozinho,
   com todos os dados acumulados. O administrador também pode clicar em
   **Treinar agora**.

### Massa de dados

A `CargaAssistente` cadastra seis clientes, cada um com compras entregues, preferências no perfil e
seis conversas avaliadas (quatro úteis e duas não úteis):

| Cliente | Perfil |
|---|---|
| Ana Souza | RPG e aventura, PC e PlayStation 5, orçamento de R$ 250 |
| Bruno Lima | Esporte e corrida, PlayStation 5 e Xbox |
| Carla Mendes | Plataforma e sandbox no Switch, joga com os filhos |
| Diego Rocha | Ação no PlayStation 5 |
| Elisa Martins | Indies de plataforma e sandbox no PC, orçamento de R$ 100 |
| Felipe Alves | Corrida e ação no Xbox |

Com a massa de dados mais as vendas do histórico, o dataset tem **150
exemplos**: 126 das vendas e 24 do feedback útil.

O catálogo inicial tem **123 jogos** (372 versões, uma por plataforma) em 14
gêneros, com estilos variados (criação, simulação, estratégia, terror, puzzle,
cooperativo, luta, tiro) e jogos de até R$ 100 em todos os gêneros e plataformas.
Cada jogo tem
**características** (ex.: Minecraft: "construir e criar o que quiser,
liberdade total, sobrevivência, multijogador"). A IA as vê no catálogo e as
usa para responder pedidos por estilo.

### Instalar a IA local (uma vez por máquina)

Tudo é gratuito. A pasta `ia-local/` traz os scripts. O ambiente Python, os
modelos e os treinos ficam fora do git.

1. Instale o **Ollama** e o **Python 3.12**:
   ```bash
   winget install --id Ollama.Ollama -e
   ```
   ```bash
   winget install --id Python.Python.3.12 -e --scope user
   ```
2. Baixe o modelo do chat no Ollama:
   ```bash
   ollama pull qwen2.5:1.5b
   ```
3. Crie o ambiente de treino e baixe o modelo base de treino (cerca de 3 GB), na
   pasta `ia-local`:
   ```bash
   py -3.12 -m venv .venv
   ```
   ```bash
   .venv\Scripts\pip install torch --index-url https://download.pytorch.org/whl/cpu
   ```
   ```bash
   .venv\Scripts\pip install -r requirements.txt sentencepiece "git+https://github.com/ggml-org/llama.cpp#subdirectory=gguf-py"
   ```
   ```bash
   .venv\Scripts\python baixar_modelo.py
   ```
4. Baixe só o conversor do llama.cpp, na pasta `ia-local`:
   ```bash
   git clone --depth 1 --filter=blob:none --sparse https://github.com/ggml-org/llama.cpp llama.cpp
   ```
   ```bash
   git -C llama.cpp sparse-checkout set conversion gguf-py
   ```
5. Suba a aplicação. Na aba **IA — Treinamento** (perfil Administrador), clique
   em **Treinar agora**.

Opcionais, por variável de ambiente ou `application.properties`:
- `nexus.ia.epocas` (padrão 2);
- `nexus.ia.retreino.novos-dados` (padrão 10);
- `nexus.ia.retreino.automatico` (padrão `true`);
- `nexus.ia.local.modelo-base` (padrão `qwen2.5:1.5b`);
- `nexus.ia.local.pasta` (padrão: a pasta `ia-local` do projeto).

> Antes da apresentação, deixe o Ollama aberto e rode um treino com
> antecedência. Depois de concluído, o modelo treinado continua em uso mesmo
> se a aplicação reiniciar. Não rode os testes Cypress antes de mostrar, porque
> eles criam clientes e jogos de teste que aparecem no catálogo.

### Roteiro da apresentação → onde mostrar

| Roteiro | Onde |
|---|---|
| 1. Integração com a IA e justificativa | Aba **IA — Treinamento**: o card do provedor e o modelo em uso. A justificativa está na seção acima. |
| 2. Recomendação personalizada | **Assistente IA** como Ana Souza: "Me recomenda um jogo?". |
| 3. Dois clientes, recomendações diferentes | A mesma pergunta como Bruno Lima. |
| 4. Ajuda na busca | "Quais jogos de corrida vocês têm?", "Tem algo até R$ 150?" |
| 5. Dúvidas sobre jogos | Perguntas livres do professor, ex.: "O Elden Ring é difícil?" |
| 6. Conteúdos relevantes | "O que mais combina com quem gosta de Hollow Knight?" |
| 7. Útil / não útil | Botões em cada resposta, "Meu feedback registrado" no painel do cliente e a tabela de feedback na aba de treinamento. |
| 8. Ajuste fino | Aba **IA — Treinamento**: dados usados (resumo, exemplos e JSONL para baixar), procedimento (4 passos), histórico dos ajustes e "dados novos para o próximo treino automático". |

### Testes automatizados

| Teste | O que verifica |
|---|---|
| Massa de dados | Clientes com preferências distintas e feedback suficiente; dataset com exemplos de vendas e de feedback. |
| Roteiros 2 e 3 | Nos exemplos de treino, Ana recebe RPG/aventura e Bruno, esporte/corrida; ninguém recebe jogo já comprado. |
| Critério e | O cliente marca gêneros, plataformas e orçamento; as preferências ficam salvas, e orçamento inválido é recusado. O catálogo tem pelo menos 3 jogos (e 3 de até R$ 100) de cada gênero em cada plataforma, cada plataforma tem o seu preço, e com vários gêneros marcados as recomendações trazem um de cada. |
| Roteiro 7 | Avaliar no chat registra o feedback: aparece para o cliente e para o administrador, e muda o dataset do próximo treino. |
| Roteiro 8 | A aba de treinamento mostra procedimento, dataset, histórico e feedback. Sem a IA pronta, o treino é recusado com a orientação. |
| Critério a | O chat é do perfil cliente (403 para o administrador); o treinamento é do administrador. |
| Roteiros 1 a 6 com a IA real | Rodam com o Ollama aberto: recomendações coerentes e diferentes para Ana e Bruno, busca, dúvida, conteúdo e avaliação de uma resposta real. |
| Conversa básica com a IA real | Rodam com o Ollama aberto: "sim" e "não, obrigado" continuam ou encerram a conversa; "quero ver somente os de PC" filtra a lista anterior; jogo procurado com erro de digitação; perguntas sobre a loja (mais barato, mais caro, mais vendidos, por empresa, quantidade) e a continuação "e de PC?"; pedidos fora do comum; um jogo de cada gênero marcado; preferências mudadas na tela sem gênero ou plataforma inventados. |

Nenhum teste inicia um ajuste fino, porque ele leva cerca de 8 horas.

### Endpoints

| Método e caminho | Perfil | Uso |
|---|---|---|
| `GET /api/assistente/status` | Cliente | IA configurada e modelo em uso |
| `GET /api/assistente/opcoes` | Cliente | Gêneros e plataformas do catálogo |
| `GET/PUT /api/clientes/{id}/preferencias` | Cliente | Preferências do perfil |
| `POST /api/clientes/{id}/assistente/mensagens` | Cliente | Mensagem ao assistente (`{conversaId, mensagem}`) |
| `GET /api/clientes/{id}/assistente/avaliacoes` | Cliente | Feedback registrado pelo cliente |
| `GET /api/clientes/{id}/assistente/recomendacoes?quantidade=5` | Cliente | Recomendações calculadas pela pontuação, sem a IA (as SUGESTÕES do prompt) |
| `PUT /api/assistente/mensagens/{id}/avaliacao` | Cliente | `{avaliacao: "UTIL" \| "NAO_UTIL"}` |
| `GET /api/ia/status` | Administrador | Provedor, modelo em uso, contagens e dados novos |
| `GET /api/ia/dataset` e `/api/ia/dataset/arquivo` | Administrador | Resumo e JSONL do próximo ajuste fino |
| `GET/POST /api/ia/treinamentos` | Administrador | Histórico e início de um ajuste fino |
| `GET /api/ia/feedbacks` | Administrador | Todas as avaliações registradas |

## Cadastro de jogos, precificação e estoque (`cadastro-jogos.cy.js`)

Aba **Jogos** (perfis Administrador e Gerente de vendas). O código do jogo
(`JOG-000000`) é gerado pelo sistema (RNF0021) e todas as operações vão para o
log de auditoria (RNF0012).

| Requisito | Como o sistema atende |
|---|---|
| RF0011 / RN0011 / RN0012 | Cadastro com todos os dados do DRS (título, plataforma, gênero e categorias adicionais, desenvolvedora, distribuidora, edição, ano, classificação, código do produto, mídias, sinopse, dimensões, peso, código de barras e grupo de precificação); código de barras repetido é recusado |
| RN0013 / RF0052 | Preço de venda = maior valor de custo × (1 + margem do grupo): Independentes 25%, Catálogo 35% e Lançamentos 45%, arredondado em centavos |
| RN0014 | Preço abaixo da margem só com o perfil **Gerente de vendas** e justificativa (o administrador recebe 422 `RN0014`) |
| RF0012 / RF0016 / RN0015 / RN0017 | Inativar e ativar com categoria e justificativa obrigatórias; o histórico fica no jogo e o jogo inativo sai da Loja |
| RF0013 / RN0016 | Inativação automática todo dia às 3h (ou pelo botão **Executar agora**): jogos ativos sem estoque com vendas abaixo do valor mínimo no período viram FORA DE MERCADO |
| RF0014 / RF0015 | Alteração de todos os dados e consulta com filtros isolados ou combinados |
| RF0051 / RN0050 / RN0051 / RN0061 / RN0062 / RNF0064 | Entrada em estoque com quantidade, custo, fornecedor e data; soma ao estoque e recalcula o preço pelo maior custo |
| RF0058 / RN0074 | Exportação dos dados do gráfico em planilha e o critério de status APROVADA, EM TRANSPORTE e ENTREGUE na análise |

### Endpoints

| Método e rota | Uso |
|---|---|
| `GET /api/jogos/consulta?titulo=&categoria=&plataforma=&situacao=...` | Consulta com filtros |
| `GET /api/jogos/{id}` · `POST /api/jogos` · `PUT /api/jogos/{id}` | Detalhes, cadastro e alteração |
| `PATCH /api/jogos/{id}/inativar` · `PATCH /api/jogos/{id}/ativar` · `GET /api/jogos/{id}/situacoes` | Inativação, ativação e histórico |
| `POST /api/jogos/{id}/entradas` · `GET /api/jogos/{id}/entradas` | Entrada em estoque e histórico das entradas |
| `POST /api/jogos/inativacao-automatica` | Executa a inativação automática na hora |
| `GET /api/grupos-precificacao` · `PUT /api/grupos-precificacao/{id}` | Grupos e margem de lucro |
| `GET /api/analises/vendas-por-categoria/planilha` | Planilha (CSV) com os dados do gráfico |

As rotas de gestão exigem o cabeçalho `X-Perfil: ADMINISTRADOR` ou
`X-Perfil: GERENTE_VENDAS`; o cliente recebe **403**.

## Produto: jogo no lugar de livro

O DRS descreve um e-commerce de livros; o Nexus é um e-commerce de jogos.
As regras de venda se aplicam sem mudança, trocando apenas o produto:

| DRS (livro) | Nexus (jogo) |
|---|---|
| Livro | `Jogo` (edição física, com peso para o frete) |
| Categoria | Gênero (Ação, RPG, Esporte…) |
| Autor / Editora | Desenvolvedora / Distribuidora |
| ISBN / Código de barras | Código de barras |
| — | Plataforma (PlayStation 5, Xbox Series X\|S, Nintendo Switch, PC) e classificação indicativa (L, 10, 12, 14, 16, 18) |

## Regras simuladas no fluxo de vendas

O DRS não define alguns valores concretos; as convenções abaixo estão
centralizadas no código e documentadas aqui para a apresentação:

- **Frete (RF0034)** — base por UF de entrega (SP: R$ 10,00; demais estados
  do Sul e Sudeste: R$ 15,00; demais: R$ 25,00) + R$ 5,00 por kg dos itens
  (`FreteService`). O critério também aparece na tela da compra.
- **Pagamento (RN0034–RN0036)** — os cupons são aplicados primeiro, pelo
  valor máximo; o restante vai para os cartões, cuja soma deve fechar o valor
  a pagar. Um cartão abaixo de R$ 10,00 só é aceito quando é o único cartão
  e completa um pagamento feito com cupons. Se os cupons superarem a compra,
  o cupom de troca com a diferença é emitido na finalização (desde que
  nenhum cupom seja desnecessário).
- **Cupons de troca** — gerados pelo sistema com a diferença de uma compra
  paga com cupons (RN0036) e no recebimento de uma troca (RF0044). Para
  preparar cenários, também podem ser cadastrados pela Gestão de vendas
  (cupom do tipo Troca) ou por `POST /api/cupons`.
- **Operadora de cartão (RN0037)** — simulada: recusa cartões cujo número
  termina em `0000` e aprova os demais (`OperadoraCartaoSimulada`).
- **Validação automática do pagamento (RN0037 / RN0038)** — ao finalizar
  uma compra, o `PedidoService` publica o evento `CompraFinalizadaEvent`;
  depois da gravação, a `ValidacaoAutomaticaPagamento` agenda a validação
  daquela compra para 3 s depois. Ela valida cupons (validade) e cartões
  (operadora) e define APROVADA (com baixa no estoque) ou REPROVADA (itens
  desbloqueados, cupons de uso único liberados e o cupom de diferença
  cancelado). Não há consulta periódica ao banco: sem compras novas, nada
  roda. Os 3 s deixam o status EM PROCESSAMENTO visível na tela e podem
  ser mudados pela propriedade opcional `nexus.pagamento.atraso-segundos`.
  Na subida da aplicação, compras que tenham ficado EM PROCESSAMENTO são
  validadas.
- **Troca (RF0040–RF0044, RN0041–RN0043)** — só para pedidos ENTREGUE. Na
  troca de itens, cada item selecionado vira um pedido de troca próprio
  (tipo "Item") e o pedido continua ENTREGUE para os demais itens; a
  quantidade é limitada ao que foi comprado menos o que já está em troca.
  Na troca da compra inteira, um único pedido de troca leva todos os
  itens e o próprio pedido acompanha os status (EM TROCA → TROCA
  AUTORIZADA → TROCADO); ela não é aceita se algum item do pedido já tiver
  troca. O cupom gerado vale o preço pago pelos itens devolvidos (sem
  frete). Ao confirmar o recebimento, o administrador indica se os itens
  voltam ao estoque (marcado por padrão — RF0054). Estorno no cartão e
  recusa da troca não fazem parte do escopo.
- **Notificações (RNF0046)** — a autorização da troca gera uma notificação
  para o cliente, exibida no topo da Loja (com contador de não lidas); o
  recebimento da troca gera outra, com o cupom disponível.
- **Bloqueio do carrinho (RN0044)** — o prazo é o parâmetro
  `PRAZO_BLOQUEIO_CARRINHO_SEGUNDOS` (padrão 1800 s), editável na Gestão de
  vendas. Conta a partir do último item incluído; o aviso aparece quando
  faltam 5 minutos ou menos.
- **Disponível para venda** — estoque físico − itens de compras EM
  PROCESSAMENTO − itens bloqueados nos carrinhos de outros clientes.
- **Ranking (RN0027)** — 1 ponto a cada R$ 100,00 em compras efetivadas
  (APROVADA, EM TRANSPORTE ou ENTREGUE).
- **Cupons promocionais iniciais (RNF0013)** — `PROMO10`, `PROMO20`,
  `GAMER5` e `VENCIDO10` (vencido, para demonstrar a RN0037).

## Sobre o telefone (RN0026)

O DRS exige que o telefone seja composto por tipo, DDD e número — por
isso o campo não é um texto livre único, e sim três campos separados
(`telefoneTipo`, `telefoneDdd`, `telefoneNumero`) tanto no cadastro
quanto na alteração de dados cadastrais, com validação de formato
(DDD com 2 dígitos, número com 8 ou 9 dígitos) no backend.

## Sobre o escopo de Endereço e Cartão

O "endereço residencial" pedido em RN0026 (parte do cadastro básico do
cliente) é diferente dos endereços de RF0026: aquele é um dado de
identificação do cliente; estes são os endereços de entrega/cobrança
usados nas compras, com múltiplos registros por cliente. Por isso o
Cliente mantém seus próprios campos de endereço residencial, e
Endereco/Cartão são entidades à parte, vinculadas por `clienteId`.

Para que RN0021 e RN0022 (ao menos um endereço de cobrança e um de
entrega) já valham a partir do cadastro — e não só depois que o cliente
adicionar um endereço manualmente em RF0026 — o endereço residencial
informado no cadastro é replicado automaticamente como o primeiro
registro da lista de endereços, com tipo `AMBOS` (apelido "Residencial").
Ele aparece normalmente na tela de "Endereços do cliente" e pode ser
removido como qualquer outro, desde que a remoção não deixe o cliente
sem cobrança ou sem entrega.

## Sobre o log de auditoria (RNF0012)

Como o sistema não implementa autenticação, o campo "usuário responsável"
é preenchido com o código do cliente nas ações feitas por ele (cadastro,
carrinho, compra, solicitação de troca), com `admin` nas ações da Gestão
de vendas (despachar, entregar, autorizar troca, confirmar recebimento,
reentrada no estoque, estoque, cupons, parâmetros) e com `sistema` nas
ações automáticas (validação do pagamento, notificações). Em um
sistema com login real, este valor viria do usuário autenticado na
sessão. A auditoria cobre inserções e alterações (INSERT/UPDATE),
conforme o texto literal do requisito; remoções não geram log.
