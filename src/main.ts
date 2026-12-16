import { ClickHouseAdapter } from './adapters/outbound/clickhouse/clickhouse.adapter.ts';
import { OracleAdapter } from './adapters/outbound/oracle/oracle.adapter.ts';
import { startMcpServer } from './adapters/inbound/mcp/server.ts';
import { loadConnections, type ConnectionConfig } from './config/connections.ts';
import { loadEnv, missingKnownEnvs, type Env } from './config/env.ts';
import { DatabaseService, type Connection } from './core/services/database.service.ts';

function toConnection(name: string, cfg: ConnectionConfig, env: Env): Connection {
  const need = cfg.type === 'oracle' ? [cfg.userEnv, cfg.passwordEnv] : [cfg.passwordEnv];
  const get = (k: string) => env[k] ?? '';
  return {
    info: { name, type: cfg.type, missing: need.filter((k) => !env[k]) },
    create: () => cfg.type === 'oracle'
      ? new OracleAdapter({ connectString: cfg.connectString, user: get(cfg.userEnv), password: get(cfg.passwordEnv), libDir: env.ORACLE_LIB_DIR })
      : new ClickHouseAdapter({ url: cfg.url, username: cfg.username, password: get(cfg.passwordEnv) }),
  };
}

const env = loadEnv();
const missing = missingKnownEnvs(env);
if (missing.length) console.error(`[sefaz-db-mcp] envs ausentes: ${missing.join(', ')}`); // stdout é do protocolo MCP

const configs = await loadConnections();
await startMcpServer(new DatabaseService(new Map(Object.entries(configs).map(([n, c]) => [n, toConnection(n, c, env)]))));
