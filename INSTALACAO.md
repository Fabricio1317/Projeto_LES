# Nexus — instruções de ambiente, banco de dados e deploy

Passo a passo para montar o ambiente de desenvolvimento, criar e popular o banco,
configurar as variáveis e as chaves, rodar os testes e publicar a aplicação.
Basta seguir na ordem. Os comandos estão em PowerShell (Windows). No Linux e no macOS
os comandos são os mesmos, trocando `\` por `/` nos caminhos.

## 1. Versões usadas

| Ferramenta | Versão | Para quê |
|---|---|---|
| Java (JDK) | 21 | Backend (Spring Boot 3.3.4). Também roda em JDK 22+ |
| Maven | 3.9 | Build e execução do backend |
| PostgreSQL | 18 (funciona do 15 em diante) | Banco de dados |
| Node.js | 20 LTS ou mais novo | Só para os testes automatizados (Cypress 13.17) |
| Google Chrome | atual | Navegador dos testes Cypress e do sistema |
| Ollama | 0.40 ou mais novo | IA generativa do assistente (modelo Qwen2.5 1.5B, local e gratuito) |
| Python | 3.12 | Só para o ajuste fino da IA (opcional) |
| Git | qualquer | Baixar o código |

O frontend (HTML, CSS e JavaScript puro) é servido pelo próprio Spring Boot:
não há build de frontend nem servidor separado.

## 2. Baixar o código

```powershell
git clone https://github.com/Fabricio1317/Projeto_LES.git
cd Projeto_LES
```

## 3. Instalar as ferramentas (uma vez por máquina)

Java, Node.js e Ollama pelo `winget` (Windows 10/11):

```powershell
winget install --id Microsoft.OpenJDK.21 -e
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Ollama.Ollama -e
```

- **PostgreSQL:** instalador em <https://www.postgresql.org/download/windows/>. Na
  instalação, anote a senha escolhida para o usuário `postgres`.
- **Maven:** baixe o `apache-maven-3.9.x-bin.zip` em <https://maven.apache.org/download.cgi>,
  extraia (ex.: `C:\maven`) e acrescente `C:\maven\bin` ao `PATH`. Quem usa o IntelliJ IDEA
  pode usar o Maven que vem com ele.
- **Chrome:** <https://www.google.com/chrome/>.
Feche e abra o terminal depois de instalar, para o `PATH` ser atualizado, e confira:

```powershell
java -version
mvn -v
psql --version
node -v
ollama --version
```

Se `psql` não for encontrado, use o caminho completo:
`& "C:\Program Files\PostgreSQL\18\bin\psql.exe"`.

## 4. Criar e popular o banco de dados

Os scripts ficam em `banco-de-dados/`:

| Script | O que faz |
|---|---|
| `01_criacao_tabelas.sql` | Cria as 25 tabelas, com chaves, identidades, índices e chaves estrangeiras. Apaga as tabelas do Nexus antes, se já existirem, então pode ser rodado de novo para voltar ao estado inicial. |
| `02_carga_dados.sql` | Insere os dados da apresentação: parâmetros do carrinho e da inativação automática, os três grupos de precificação, catálogo (123 jogos em 372 versões), cupons promocionais, 7 clientes com preferências e conversas avaliadas, e 54 pedidos de nov/2025 a nov/2026, que geram o gráfico de análise. |

Na raiz do projeto, com a senha do `postgres` em mãos:

```powershell
$env:PGCLIENTENCODING = "UTF8"
psql -h localhost -U postgres -c "CREATE DATABASE nexus ENCODING 'UTF8' TEMPLATE template0"
psql -h localhost -U postgres -d nexus -v ON_ERROR_STOP=1 -f banco-de-dados/01_criacao_tabelas.sql
psql -h localhost -U postgres -d nexus -v ON_ERROR_STOP=1 -f banco-de-dados/02_carga_dados.sql
```

Cada comando pede a senha do `postgres`. Para conferir:

```powershell
psql -h localhost -U postgres -d nexus -c "SELECT count(*) AS jogos FROM jogo; SELECT count(*) AS pedidos FROM pedido;"
```

O esperado é 372 jogos e 54 pedidos. Os scripts também rodam no pgAdmin ou no DBeaver:
abra o arquivo conectado ao banco `nexus` e execute o script inteiro.

## 5. Configurar a aplicação (variáveis e chaves)

As credenciais ficam em `backend/src/main/resources/application.properties`, que **não vai
para o git**. Crie esse arquivo a partir do exemplo:

```powershell
Copy-Item backend\src\main\resources\application.properties.example backend\src\main\resources\application.properties
```

Abra o arquivo e troque `SUA_SENHA_AQUI` pela senha do `postgres`. O resto já vem pronto:

| Propriedade | Valor | Observação |
|---|---|---|
| `spring.datasource.url` | `jdbc:postgresql://localhost:5432/nexus?stringtype=unspecified` | Banco criado no passo 4 |
| `spring.datasource.username` / `password` | `postgres` / sua senha | |
| `spring.jpa.hibernate.ddl-auto` | `validate` | Usa as tabelas dos scripts. Com `create-drop`, o Hibernate recria as tabelas a cada subida e as cargas em Java repõem os mesmos dados de demonstração. |

Em vez do arquivo, qualquer propriedade pode ir em variável de ambiente (é o jeito
recomendado em servidor), trocando `.` e `-` por `_` e usando maiúsculas:

```powershell
$env:SPRING_DATASOURCE_PASSWORD = "sua_senha"
$env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:5432/nexus?stringtype=unspecified"
```

**Chaves de API.** A IA padrão (Ollama, local) não usa chave. A alternativa paga, Google
Vertex AI (`nexus.ia.provedor=vertex`), usa um arquivo de credencial de conta de serviço do
Google Cloud. Guarde o arquivo **fora do projeto** e aponte para ele:

```powershell
$env:NEXUS_IA_PROVEDOR = "vertex"
$env:NEXUS_IA_PROJETO = "id-do-projeto-google"
$env:GOOGLE_APPLICATION_CREDENTIALS = "C:\chaves\credencial-google.json"
```

Nenhuma senha ou chave real fica no repositório: o `.gitignore` exclui o
`application.properties`, e o exemplo traz só `SUA_SENHA_AQUI`.

## 6. Preparar a IA do assistente (Ollama)

O chat de recomendação usa o Ollama rodando na própria máquina. Com o Ollama aberto
(ele fica na bandeja do Windows depois de instalado), baixe o modelo base:

```powershell
ollama pull qwen2.5:1.5b
```

Isso basta para o chat funcionar. O modelo **ajustado** (`nexus-recomendador-v5`, treinado
com as vendas e o feedback) tem cerca de 1,6 GB e não vai para o git. Há duas formas de usá-lo:

- **Instalar o modelo já treinado**: baixe o `nexus-v5.zip` (cerca de 1,6 GB) pelo link
  https://drive.google.com/file/d/1-KYKI0cQJC1mON94pEoXUv5dtaOeqYgP/view?usp=drive_link
  e extraia. A pasta `nexus-v5` traz o `instalar-v5.ps1` e, ao lado dele, a pasta
  `nexus-recomendador-v5` (`modelo.gguf`, `Modelfile` e `status.json`). Dentro de `nexus-v5`, rode:
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\instalar-v5.ps1 -Projeto "C:\caminho\do\nexus-crud"
  ```
  O script confere o Ollama, copia o modelo para `ia-local\treinamentos\nexus-recomendador-v5`,
  registra o modelo no Ollama e baixa o modelo base `qwen2.5:1.5b` de reserva. Outra forma,
  pela raiz do projeto: `.\ia-local\instalar_modelo_ajustado.ps1 -PastaModelo "C:\caminho\nexus-v5\nexus-recomendador-v5"`.
- **Treinar na própria máquina**: siga a seção "Instalar a IA local" do `README.md`
  (Python 3.12, PyTorch e o conversor do llama.cpp) e clique em **Treinar agora** na aba
  **IA — Treinamento**. Na CPU, o treino leva algumas horas.

Na subida, a aplicação procura o último modelo ajustado no Ollama e passa a usá-lo no chat.
Sem ele, o chat responde com o modelo base `qwen2.5:1.5b`.

## 7. Subir a aplicação (desenvolvimento)

```powershell
cd backend
mvn spring-boot:run
```

Quando aparecer `Started NexusClienteApplication`, abra <http://localhost:8080>.
O sistema não tem login: o perfil (**Cliente** ou **Administrador**) é escolhido no canto
superior direito.

| Aba | Perfil | O que tem |
|---|---|---|
| Cadastrar / Consultar | qualquer | Clientes, endereços, cartões, senha e transações |
| Loja | Cliente | Catálogo, carrinho, compra, minhas compras, trocas, cupons e notificações |
| Gestão de vendas | Administrador | Despachar, confirmar entrega, autorizar troca, receber troca, estoque, cupons e parâmetros |
| Análise de vendas | Administrador | Gráfico de vendas por categoria e período |
| Assistente IA | Cliente | Chat de recomendação com avaliação útil / não útil |
| IA — Treinamento | Administrador | Dataset, histórico e disparo do ajuste fino |
| Auditoria | qualquer | Log das operações de escrita |

Clientes de demonstração: Ana Souza, Bruno Lima, Carla Mendes, Diego Rocha, Elisa Martins e
Felipe Alves (senha `Nexus@2026`) e Cliente Histórico de Vendas (senha `Historico@2026`).
Cupons promocionais: `PROMO10`, `PROMO20`, `GAMER5` e `VENCIDO10` (vencido).
O cupom de **troca** sempre pertence a um cliente: para o roteiro de compra de um cliente
novo, o administrador o cria em **Gestão de vendas → Cupons** (tipo Troca, informando o
código do cliente), ou o sistema o gera ao receber uma troca.

## 8. Rodar os testes automatizados

Todos os testes são do Cypress (191 testes em 7 arquivos; o projeto não usa JUnit). Eles
precisam da aplicação rodando em `http://localhost:8080`. Em outro terminal, na raiz do
projeto:

```powershell
npm install
npx cypress open
```

O `cypress open` mostra o navegador e permite rodar cada arquivo. Para rodar tudo direto e
ver o relatório no terminal:

```powershell
npx cypress run --browser chrome --headed
```

| Arquivo | Testes | O que cobre |
|---|---|---|
| `cypress/e2e/cliente-crud.cy.js` | 37 | Clientes, endereços, cartões, senha e auditoria |
| `cypress/e2e/pedido-caminho-feliz.cy.js` | 23 | Carrinho, frete, pagamento com cartões e cupons e finalização |
| `cypress/e2e/venda-ponta-a-ponta.cy.js` | 30 | Aprovação, bloqueio do carrinho, despacho, entrega, troca, cupom e segurança |
| `cypress/e2e/analise-vendas.cy.js` | 11 | Gráfico de vendas por categoria e período |
| `cypress/e2e/assistente-ia.cy.js` | 24 | Assistente de IA (os testes de conversa real precisam do Ollama aberto) |
| `cypress/e2e/cadastro-jogos.cy.js` | 27 | Jogos, precificação, entrada em estoque, perfil gerente de vendas, loja e itens finais da análise |
| `cypress/e2e/regras-negocio.cy.js` | 39 | Regras de negócio pela API: cadastro de cliente, conferência das respostas da IA (precisa do Ollama), preço, jogos, entrada em estoque e inativação automática |

Para tirar os prints da apresentação, rode com `--env prints=1`: no fim de cada cenário o
Cypress fotografa a própria janela (testes aprovados à esquerda, tela do sistema à direita)
e salva em `cypress/screenshots/`:

```powershell
npx cypress run --env prints=1
```

Os testes criam clientes e jogos próprios. Para voltar o banco ao estado da apresentação,
rode de novo os dois scripts do passo 4.

## 9. Publicar a aplicação (deploy)

A aplicação é um único `.jar` com o backend e o frontend. Ela precisa de um PostgreSQL e,
para o chat, de um Ollama na mesma máquina (ou acessível pela rede).

1. **Gerar o pacote:**
   ```powershell
   cd backend
   mvn clean package
   ```
   O pacote fica em `backend/target/nexus-cliente-crud-1.0.0.jar`.
2. **Preparar o servidor:** instale Java 21, PostgreSQL e Ollama (passo 3), crie e popule
   o banco (passo 4) e baixe o modelo (passo 6).
3. **Copiar o `.jar`** para o servidor (ex.: `C:\nexus\` ou `/opt/nexus/`).
4. **Configurar por variáveis de ambiente**, sem senha em arquivo:
   ```powershell
   $env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:5432/nexus?stringtype=unspecified"
   $env:SPRING_DATASOURCE_USERNAME = "postgres"
   $env:SPRING_DATASOURCE_PASSWORD = "sua_senha"
   $env:SPRING_JPA_HIBERNATE_DDL_AUTO = "validate"
   $env:SERVER_PORT = "8080"
   ```
5. **Subir:**
   ```powershell
   java -jar nexus-cliente-crud-1.0.0.jar
   ```
6. **Liberar o acesso:** abra a porta 8080 no firewall ou coloque um proxy reverso com
   HTTPS na frente (ex.: Nginx ou Caddy apontando para `localhost:8080`).

Para deixar rodando como serviço no Linux (systemd), crie `/etc/systemd/system/nexus.service`:

```ini
[Unit]
Description=Nexus e-commerce de jogos
After=network.target postgresql.service

[Service]
User=nexus
WorkingDirectory=/opt/nexus
Environment=SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/nexus?stringtype=unspecified
Environment=SPRING_DATASOURCE_USERNAME=postgres
EnvironmentFile=/opt/nexus/segredos.env
Environment=SPRING_JPA_HIBERNATE_DDL_AUTO=validate
ExecStart=/usr/bin/java -jar /opt/nexus/nexus-cliente-crud-1.0.0.jar
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

O arquivo `/opt/nexus/segredos.env` guarda só `SPRING_DATASOURCE_PASSWORD=...`, com
permissão de leitura apenas para o usuário `nexus`. Depois:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now nexus
```

No Windows, o mesmo `java -jar` pode virar serviço com o NSSM, ou ser iniciado pelo
Agendador de Tarefas na inicialização.

## 10. Problemas comuns

| Sintoma | Causa e solução |
|---|---|
| `password authentication failed for user "postgres"` | Senha errada no `application.properties` ou na variável `SPRING_DATASOURCE_PASSWORD`. |
| `Schema-validation: missing table` na subida | O banco não foi criado pelos scripts. Rode o passo 4 ou use `ddl-auto=create-drop`. |
| `Port 8080 was already in use` | Outra instância está rodando. Feche-a ou use `SERVER_PORT=8081`. Rode só uma instância por banco. |
| Chat diz que a IA não está configurada | O Ollama está fechado ou sem modelo. Abra o Ollama e rode `ollama pull qwen2.5:1.5b`. |
| Texto com acentos quebrados no `psql` | Defina `$env:PGCLIENTENCODING = "UTF8"` antes de rodar os scripts. |
| Cypress não encontra a página | A aplicação precisa estar no ar em `http://localhost:8080` antes do `npx cypress`. |
