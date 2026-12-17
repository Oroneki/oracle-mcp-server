# sefaz-db-mcp

Servidor MCP (stdio) para os bancos da SEFAZ (Oracle, ClickHouse, Postgres, MySQL), em Bun, com arquitetura hexagonal e distribuído como um `.exe` único.

```
src/
  main.ts                         # só monta: config -> service -> servidor MCP
  bootstrap/                      # load-config, adapter-factory, lifecycle (crash/encerramento)
  shared/logger.ts                # log JSON (stderr + arquivo), segredos mascarados
  config/
    env/                          # load-env, dotenv, windows-registry, types (Env, Lookup)
    connections/                  # schema (zod), load (arquivo + envs), resolve (defaults + credenciais)
  core/                           # sem dependência de driver, MCP ou config
    domain/                       # query, connection, read-only (trava de só leitura)
    ports/database.port.ts
    services/database.service.ts
  adapters/
    inbound/mcp/                  # server, audit, tools/ (uma tool por arquivo + index)
    outbound/
      shared/                     # redact, split-table
      oracle/                     # *.adapter, *.config, *.queries (oracledb, modo Thin)
      clickhouse/                 # *.adapter, *.config, *.queries (@clickhouse/client)
      sql/                        # *.adapter, *.config, *.dialects (Postgres e MySQL via Bun.SQL)
```

Banco de tipo novo: crie `adapters/outbound/<banco>/` implementando `DatabasePort`, adicione o schema em `config/connections/schema.ts` e o `case` em `bootstrap/adapter-factory.ts`. Tool nova: um `*.tool.ts` em `adapters/inbound/mcp/tools/` e uma linha no `index.ts`. Conexão nova de um tipo já suportado: só o `connections.json`.

## Uso

```sh
bun install
bun test
bun run build      # gera dist/sefaz-db-mcp.exe
```

1. Copie `connections.example.json` para `connections.json` e `.env.example` para `.env`, ambos ao lado do `.exe` (os dois são ignorados pelo git).
2. Preencha o `.env` ou defina as mesmas variáveis como envs de usuário do Windows.
3. Registre no cliente MCP (abaixo).

## Cliente MCP

As envs podem vir de três lugares: do `.env` ao lado do `.exe`, das envs de usuário do Windows ou do bloco `env` do cliente MCP. Este último vence os outros dois. Senhas ficam melhor no `.env` ou nas envs de usuário do que no JSON do cliente.

**Claude Code** (vale para todos os projetos do usuário):

```powershell
claude mcp add sefaz-db --scope user -- C:\sefaz-db-mcp\sefaz-db-mcp.exe

# com envs passadas pelo cliente:
claude mcp add sefaz-db --scope user -e MCP_ENV_FILE=C:/sefaz-db-mcp/.env -e MCP_LOG_FILE=C:/sefaz-db-mcp/logs/mcp.log -- C:\sefaz-db-mcp\sefaz-db-mcp.exe
```

Ou, só para um projeto, um `.mcp.json` na raiz dele:

```json
{
  "mcpServers": {
    "sefaz-db": {
      "command": "C:/sefaz-db-mcp/sefaz-db-mcp.exe",
      "env": { "MCP_ENV_FILE": "C:/sefaz-db-mcp/.env" }
    }
  }
}
```

**Claude Desktop**: em `%APPDATA%\Claude\claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "sefaz-db": {
      "command": "C:/sefaz-db-mcp/sefaz-db-mcp.exe",
      "env": {
        "MCP_ENV_FILE": "C:/sefaz-db-mcp/.env",
        "MCP_LOG_FILE": "C:/sefaz-db-mcp/logs/mcp.log"
      }
    }
  }
}
```

Use `/` nos caminhos dentro do JSON (ou `\\`). Depois de mudar a config, reinicie o cliente. Para conferir, peça "lista as conexões" (tool `list_connections`).

## Configuração

Nada de host, porta, usuário ou limite fica fixo: o `connections.example.json` só referencia envs (`${VAR}`) e o `.env.example` lista todas, com valores fictícios.

| O quê | Onde |
|---|---|
| Conexões autorizadas | `connections.json`: só existem as declaradas nele |
| Caminho do arquivo | `MCP_CONNECTIONS_FILE`; senão ao lado do `.exe`; senão a pasta atual |
| Valores do arquivo | `${VAR}` em qualquer texto; env ausente encerra o startup com o nome dela |
| Credenciais | `passwordEnv` e `userEnv` por conexão; `defaults.userEnv` como padrão; `user` literal vence |
| Padrões | `MCP_DEFAULT_MAXROWS`, `_QUERYTIMEOUTMS`, `_READONLY`, `_POOLMIN`, `_POOLMAX`, `_CONFIRMROWS` (sem env: 1000, 30000, true, 0, 4, 100000) |
| Sobrescrever um campo de uma conexão | `MCP_<CONEXAO>_<CAMPO>`, ex.: `MCP_DATALAKE_MAXROWS=5000` |
| Arquivo `.env` | `MCP_ENV_FILE`; senão `.env` ao lado do `.exe`. Aceita `${VAR}` (do próprio arquivo ou do ambiente; aspas simples = literal). Prioridade: processo > envs de usuário do Windows > `.env` |
| Log | `MCP_LOG_LEVEL` (debug, info, warn, error), `MCP_LOG_FILE`, `MCP_LOG_SQL=false` para não gravar o SQL |

## Segurança

- **Só leitura por padrão** (`readOnly: true`), em duas barreiras:
  1. O core aceita uma instrução por chamada, começando com SELECT, WITH, SHOW, DESCRIBE ou EXPLAIN.
  2. O banco também recusa escrita: transação `read only` no Oracle, Postgres e MySQL, e `readonly=2` no ClickHouse.
- Mesmo assim, prefira usuários de banco só de leitura.
- **Timeout por consulta**: `callTimeout` no Oracle, `statement_timeout` no Postgres, `max_execution_time` no MySQL e no ClickHouse.
- **Confirmação de consulta custosa**: antes de cada SELECT/WITH o servidor roda o EXPLAIN do banco. Se alguma tabela vai ler `confirmRows` linhas ou mais, a consulta **não executa**: o cliente MCP mostra ao usuário o aviso (tabela, linhas estimadas, se a leitura é sem índice) e pergunta se deve executar mesmo assim. Quem confirma é o usuário, não o modelo. Com "sim" a consulta executa e o aceite vai para o log. Com "não", ou num cliente sem suporte a essa pergunta (elicitation do MCP), ela não executa. O tamanho da tabela vem de `all_tables.num_rows` no Oracle, `pg_class.reltuples` no Postgres, `rows` do EXPLAIN no MySQL e `EXPLAIN ESTIMATE` no ClickHouse, então depende de estatísticas atualizadas. Se o EXPLAIN falhar (por exemplo, sem `PLAN_TABLE` no Oracle), a consulta executa sem pedir confirmação e o motivo fica no log em nível debug. `confirmRows: 0` desliga.
- **Logs e erros** nunca mostram senha, host, URL ou string de conexão: os adapters filtram os erros, e o logger mascara esses valores de novo antes de escrever.
- **Secret manager**: as credenciais passam por uma `Lookup` (`(chave) => valor`). Basta trocar a que é passada a `resolveConnections` em `bootstrap/load-config.ts`.

## Log

Uma linha JSON por evento, no stderr (o stdout é do protocolo MCP) e, com `MCP_LOG_FILE`, também em arquivo. A gravação é síncrona, então a linha está no disco mesmo se o processo cair. Cada chamada de tool gera uma linha de auditoria com tool, conexão, SQL, duração, quantidade de linhas e erro. Também são registrados o startup, as conexões indisponíveis, exceções não tratadas e o encerramento.

Veja o [TODO.md](TODO.md) para o que falta.
