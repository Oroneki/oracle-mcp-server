# db-mcp

Servidor MCP (stdio) único para os diversos bancos de dados (Oracle, ClickHouse, Postgres, MySQL), em Bun, com arquitetura hexagonal e distribuído como um `.exe` único.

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
      oracle/                     # *.adapter, *.config, *.queries, *.driver (oracledb: Thin ou Thick)
      clickhouse/                 # *.adapter, *.config, *.queries (@clickhouse/client)
      sql/                        # *.adapter, *.config, *.dialects (Postgres e MySQL via Bun.SQL)
```

Banco de tipo novo: crie `adapters/outbound/<banco>/` implementando `DatabasePort`, adicione o schema em `config/connections/schema.ts` e o `case` em `bootstrap/adapter-factory.ts`. Tool nova: um `*.tool.ts` em `adapters/inbound/mcp/tools/` e uma linha no `index.ts`. Conexão nova de um tipo já suportado: só o `connections.json`.

## Uso

```sh
bun install
bun test
bun run build      # gera dist/db-mcp.exe (arquivo único, já com o binário Thick do oracledb dentro)
BUILD_INSTANT_CLIENT_DIR=C:\oracle\instantclient_19_27 bun run build   # idem, com o Instant Client embutido (~217 MB)
bun run ping       # SELECT 1 em cada conexão do connections.json, com o mesmo startup do servidor
```

1. Copie `connections.example.json` para `connections.json` e `.env.example` para `.env`, ambos ao lado do `.exe` (os dois são ignorados pelo git).
2. Preencha o `.env` ou defina as mesmas variáveis como envs de usuário do Windows.
3. Registre no cliente MCP (abaixo).

## Oracle: modo Thin ou Thick

Sem Instant Client o driver roda em **Thin**: puro JavaScript, sem instalar nada. Ele não conecta em bancos antigos: senha com verificador 10G (`NJS-116: password verifier type 0x939 is not supported`) ou versão anterior à 12.1. Para esses casos existe o modo **Thick**, que passa pelo Oracle Instant Client.

O Instant Client é procurado nesta ordem:

1. **`ORACLE_LIB_DIR`**: pasta de um Instant Client descompactado na máquina (env de usuário do Windows, `.env` ou bloco `env` do cliente MCP).
2. **Embutido no `.exe`**: se o build foi feito com `BUILD_INSTANT_CLIENT_DIR`. Quem recebe o `.exe` não instala nada.
3. Nenhum dos dois: Thin.

### Gerar o `.exe` com o Instant Client embutido

1. Baixe o **Instant Client Basic Light** para Windows x64 em <https://www.oracle.com/database/technologies/instant-client/winx64-64-downloads.html> e descompacte, ex.: `C:\oracle\instantclient_19_27`.
   - Use a **19c**: o cliente 21 conecta só a partir do 12.1, e o 23 só a partir do 19. Senha com verificador 10G costuma indicar banco 10g/11g.
   - O Basic Light basta para mensagens em português e inglês.
2. `BUILD_INSTANT_CLIENT_DIR=C:\oracle\instantclient_19_27 bun run build`. Entram só as DLLs e a licença: cerca de 85 MB a mais, `.exe` com cerca de 217 MB.

No primeiro uso, o `.exe` extrai o Instant Client e o binário nativo do oracledb para `%TEMP%\db-mcp\`, uma pasta por versão (são uns 83 MB). Isso acontece porque as DLLs só carregam do disco. Nas execuções seguintes ele reaproveita os arquivos. Dois processos subindo ao mesmo tempo não se atrapalham.

O Instant Client precisa do Visual C++ Redistributable 2017 ou mais novo (x64). Quase sempre ele já está instalado. Se não estiver, o erro é `DPI-1047`.

### Comportamento

- O modo vale para todas as conexões Oracle do processo (é limitação do oracledb), e o Thick também conecta nos bancos novos.
- O startup registra o modo e a origem do Instant Client no log, ex.: `"msg":"driver oracle","mode":"thick","client":"19.27.0.0.0","source":"embutido"`.
- Se o Instant Client não carregar, o erro vai para o log e o servidor segue em Thin, então os outros bancos continuam funcionando.

## Cliente MCP

As envs podem vir de três lugares: do `.env` ao lado do `.exe`, das envs de usuário do Windows ou do bloco `env` do cliente MCP. Este último vence os outros dois. Senhas ficam melhor no `.env` ou nas envs de usuário do que no JSON do cliente.

**Claude Code** (vale para todos os projetos do usuário):

```powershell
claude mcp add db --scope user -- C:\db-mcp\db-mcp.exe

# com envs passadas pelo cliente:
claude mcp add db --scope user -e MCP_ENV_FILE=C:/db-mcp/.env -e MCP_LOG_FILE=C:/db-mcp/logs/mcp.log -- C:\db-mcp\db-mcp.exe
```

Ou, só para um projeto, um `.mcp.json` na raiz dele:

```json
{
  "mcpServers": {
    "db": {
      "command": "C:/db-mcp/db-mcp.exe",
      "env": { "MCP_ENV_FILE": "C:/db-mcp/.env" }
    }
  }
}
```

**Claude Desktop**: em `%APPDATA%\Claude\claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "db": {
      "command": "C:/db-mcp/db-mcp.exe",
      "env": {
        "MCP_ENV_FILE": "C:/db-mcp/.env",
        "MCP_LOG_FILE": "C:/db-mcp/logs/mcp.log"
      }
    }
  }
}
```

Use `/` nos caminhos dentro do JSON (ou `\\`). Depois de mudar a configuração do Claude Code ou Claude Desktop, reinicie o cliente.

**OpenCode (v2)**: depois de preparar o `.exe`, o `connections.json` e o `.env` conforme a seção [Uso](#uso), registre o servidor local (stdio) pelo PowerShell. Substitua o caminho pelo caminho absoluto do seu executável:

```powershell
opencode mcp add db --global -- "C:\db-mcp\db-mcp.exe"
```

Para registrar apenas no projeto atual, execute na raiz dele e omita `--global`.

Se preferir configurar manualmente, use o `opencode.jsonc` do projeto ou o arquivo global `~/.config/opencode/opencode.jsonc`. Se o arquivo já existir, adicione `db` a `mcp.servers`, preservando as outras entradas:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "db": {
        "type": "local",
        "command": ["C:/db-mcp/db-mcp.exe"],
        "environment": {
          "MCP_ENV_FILE": "C:/db-mcp/.env",
          "MCP_CONNECTIONS_FILE": "C:/db-mcp/connections.json"
        }
      }
    }
  }
}
```

Se o `.env` estiver em outro diretório, adicione `"environment": { "MCP_ENV_FILE": "C:/outro-diretorio/.env" }` à entrada `db`. Confira se `db` aparece como `connected` com `opencode mcp list` ou pelo comando `/mcps` dentro do OpenCode. Veja também a [documentação de MCP do OpenCode](https://opencode.ai/docs/mcp-servers).

Para conferir em qualquer cliente, peça "lista as conexões" (tool `list_connections`).

## Configuração

Nada de host, porta, usuário ou limite fica fixo: o `connections.example.json` só referencia envs (`${VAR}`) e o `.env.example` lista todas, com valores fictícios.

| O quê | Onde |
|---|---|
| Conexões autorizadas | `connections.json`: só existem as declaradas nele |
| Caminho do arquivo | `MCP_CONNECTIONS_FILE`; senão ao lado do `.exe`; senão a pasta atual |
| Valores do arquivo | `${VAR}` em qualquer texto; env ausente encerra o startup com o nome dela |
| Credenciais | `passwordEnv` e `userEnv` por conexão; `defaults.userEnv` como padrão; `user` literal vence |
| Padrões | `MCP_DEFAULT_MAXROWS`, `_QUERYTIMEOUTMS`, `_READONLY`, `_POOLMIN`, `_POOLMAX`, `_CONFIRMROWS` (sem env: 1000, 30000, true, 0, 4, 100000) |
| Sobrescrever um campo de uma conexão | `MCP_<CONEXAO>_<CAMPO>`, ex.: `MCP_ORACLE_PROD_MAXROWS=5000` |
| Arquivo `.env` | `MCP_ENV_FILE`; senão `.env` ao lado do `.exe`. Aceita `${VAR}` (do próprio arquivo ou do ambiente; aspas simples = literal). Prioridade: processo > envs de usuário do Windows > `.env` |
| Oracle Thick | `ORACLE_LIB_DIR`: pasta do Instant Client; senão o embutido no `.exe`; senão Thin (ver acima). No build: `BUILD_INSTANT_CLIENT_DIR` |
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
