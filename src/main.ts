import { ClickHouseAdapter } from './adapters/outbound/clickhouse/clickhouse.adapter.ts';
import { OracleAdapter } from './adapters/outbound/oracle/oracle.adapter.ts';
import { startMcpServer } from './adapters/inbound/mcp/server.ts';
import { findConnectionsFile, parseConnectionsFile, resolveConnections, type ResolvedConnection } from './config/connections.ts';
import { loadEnv } from './config/env.ts';
import type { DatabasePort } from './core/ports/database.port.ts';
import { DatabaseService, type Connection } from './core/services/database.service.ts';

const log = (msg: string) => console.error(`[sefaz-db-mcp] ${msg}`); // stdout é do protocolo MCP

// Tipos de banco suportados. Conexão nova de um tipo daqui = só editar o connections.json.
function createAdapter({ config: cfg, user = '', password = '', maxRows, poolMax }: ResolvedConnection): DatabasePort {
  switch (cfg.type) {
    case 'oracle': return new OracleAdapter({ connectString: cfg.connectString, user, password, maxRows, poolMax });
    case 'clickhouse': return new ClickHouseAdapter({ url: cfg.url, username: user, password, maxRows });
  }
}

const env = loadEnv();
const lookup = (k: string) => env[k];

let resolved: ResolvedConnection[];
try {
  const path = await findConnectionsFile(lookup);
  resolved = resolveConnections(parseConnectionsFile(await Bun.file(path).json(), lookup), lookup); // troque o 2º lookup por um secret manager
  log(`config: ${path}`);
} catch (e) {
  log(`falha na configuração: ${(e as Error).message}`);
  process.exit(1);
}

for (const c of resolved) log(`${c.name} (${c.config.type}) ${c.missing.length ? `indisponível, falta ${c.missing.join(', ')}` : 'ok'}`);

const connections = new Map<string, Connection>(resolved.map((c) => [c.name, {
  info: { name: c.name, type: c.config.type, missing: c.missing },
  create: () => createAdapter(c),
}]));
await startMcpServer(new DatabaseService(connections));
