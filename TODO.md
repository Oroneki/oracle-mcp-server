# TODO

## Distribuição
- [ ] GitHub Actions: `bun test` + `bun run build` a cada push e `.exe` anexado a cada release (tag `v*`).
- [ ] Ícone e metadados de versão do `.exe` (`--windows-icon`, só funciona com build no Windows).
- [x] Exemplos de configuração do cliente MCP (Claude Code, Claude Desktop) no README.

## Validar na máquina da SEFAZ
- [ ] Rodar contra os bancos reais (`bun run ping`): Oracle (cent e centhomo exigem Thick: Instant Client embutido ou `ORACLE_LIB_DIR`), ClickHouse, Citsmart (Postgres) e Redmine (MySQL).
- [ ] Conferir se o perfil do usuário ClickHouse aceita `readonly=2` e `max_result_rows`. Um perfil `readonly=1` recusa a alteração desses settings.
- [ ] Conferir a leitura de envs de usuário com acento no registro.

## Melhorias conhecidas
- [ ] Rotação do arquivo de log (hoje só cresce).
- [x] Postgres/MySQL: devolver os nomes de coluna mesmo sem linhas.
- [ ] Postgres/MySQL: ler em partes em vez de buscar tudo e cortar em `maxRows` (Bun.SQL não tem cursor; só Postgres via DECLARE CURSOR).
- [x] Leitor de `.env`: expande `${VAR}`.
- [ ] Leitor de `.env`: valores em várias linhas (só se aparecer necessidade).
- [ ] Adapters para as envs ainda sem uso: SEI, BCAD (CouchDB), Citsmart e Redmine via API.
