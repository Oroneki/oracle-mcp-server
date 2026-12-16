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

Coloque `connections.json` (host/serviço por conexão, **sem senha**) ao lado do `.exe`. As senhas vêm das envs do usuário (ex.: `ORACLE_ARMA_PWD`). Se o cliente MCP foi aberto antes de a env existir, o binário lê do registro (`HKCU\Environment`).
