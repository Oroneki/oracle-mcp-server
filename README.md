# sefaz-db-mcp

Servidor MCP (stdio) para os bancos da SEFAZ, em Bun, com arquitetura hexagonal.

```
src/
  main.ts                     # composição: env + connections.json -> adapters -> MCP
  config/                     # env.ts (process.env + registro do Windows), connections.ts
  core/                       # sem dependência de driver nem de MCP
    domain/  ports/  services/
  adapters/
    inbound/mcp/              # tools: list_connections, query
    outbound/oracle|clickhouse/
```

Banco novo: crie `adapters/outbound/<banco>/` implementando `DatabasePort`, adicione o tipo em `config/connections.ts` e em `toConnection` no `main.ts`.

## Uso

```sh
bun install
bun test
bun run build      # gera dist/sefaz-db-mcp.exe
```

## Configuração

| O quê | Onde |
|---|---|
| Topologia (host, serviço, URL, usuário não secreto) | `connections.json`: copie de `connections.example.json` (não versionado) |
| Caminho do arquivo | `MCP_CONNECTIONS_FILE`; senão ao lado do `.exe`; senão a pasta atual |
| Credenciais | envs citadas no arquivo (`passwordEnv`, `userEnv`) |
| Usuário | `user` literal > `userEnv` da conexão > `defaults.userEnv` |
| Limites | `maxRows` (padrão 1000) e `poolMax` do Oracle (padrão 4) em `defaults`, sobrescrevíveis por conexão |
| Sobrescrever um campo | `MCP_<CONEXAO>_<CAMPO>`, ex.: `MCP_ARMA_CONNECTSTRING` |

- Só existem as conexões declaradas no arquivo. Uma conexão nova de um tipo já suportado não exige recompilar.
- O startup valida tudo e encerra com erro se a config for inválida. Conexão sem credencial fica indisponível e o log diz qual env falta.
- Logs mostram nome, tipo e envs ausentes, nunca senha nem string de conexão.
- Envs são lidas do processo e, no Windows, do registro do usuário (`HKCU\Environment`) para o que faltar.
- Secret manager: credenciais passam por uma `Lookup` (`(chave) => valor`). Basta trocar a que é passada a `resolveConnections` em `main.ts`.
