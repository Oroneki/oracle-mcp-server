# TODO

## Distribuição
- [ ] GitHub Actions: `bun test` + `bun run build` a cada push e `.exe` anexado a cada release (tag `v*`).
- [ ] Ícone e metadados de versão do `.exe` (`--windows-icon`, só funciona com build no Windows).
- [ ] Exemplos de configuração do cliente MCP (Claude Code, Claude Desktop) no README.

## Validar na máquina da SEFAZ
- [ ] Rodar contra os bancos reais: Oracle (versão ≥ 12.1? exige criptografia nativa? Se sim, o modo Thin não serve), ClickHouse, Citsmart (Postgres) e Redmine (MySQL).
- [ ] Conferir se o perfil do usuário ClickHouse aceita `readonly=2` e `max_result_rows`. Um perfil `readonly=1` recusa a alteração desses settings.
- [ ] Conferir a leitura de envs de usuário com acento no registro.

## Melhorias conhecidas
- [ ] Rotação do arquivo de log (hoje só cresce).
- [ ] Postgres/MySQL: usar cursor em vez de buscar tudo e cortar em `maxRows`; devolver os nomes de coluna mesmo sem linhas.
- [ ] Leitor de `.env`: não junta valores em várias linhas nem expande `${VAR}`.
- [ ] Adapters para as envs ainda sem uso: SEI, BCAD (CouchDB), Citsmart e Redmine via API.
