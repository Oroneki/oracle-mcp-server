import pkg from '../package.json' with { type: 'json' };
import { ClickHouseAdapter } from './adapters/outbound/clickhouse/clickhouse.adapter.ts';
import { OracleAdapter } from './adapters/outbound/oracle/oracle.adapter.ts';
import { SqlAdapter } from './adapters/outbound/sql/sql.adapter.ts';
import { startMcpServer } from './adapters/inbound/mcp/server.ts';
import { findConnectionsFile, parseConnectionsFile, resolveConnections, type ResolvedConnection } from './config/connections.ts';
import { loadEnv } from './config/env.ts';
import type { DatabasePort } from './core/ports/database.port.ts';
import { DatabaseService, type Connection } from './core/services/database.service.ts';
import { addSecrets, configureLogger, log } from './log.ts';

// Tipos de banco suportados. Conexão nova de um tipo daqui = só editar o connections.json.
function createAdapter({ config: cfg, user = '', password = '', options, pool }: ResolvedConnection): DatabasePort {
  switch (cfg.type) {
    case 'oracle': return new OracleAdapter({ connectString: cfg.connectString, user, password, pool, options });
    case 'clickhouse': return new ClickHouseAdapter({ url: cfg.url, username: user, password, pool, options });
    case 'postgres':
    case 'mysql': return new SqlAdapter({ adapter: cfg.type, host: cfg.host, port: cfg.port, database: cfg.database, username: user, password, pool, options });
  }
}

const fatal = (msg: string) => (e: unknown): never => {
  log.error(msg, { error: e });
  process.exit(1);
};
process.on('uncaughtException', fatal('exceção não tratada'));
process.on('unhandledRejection', fatal('promise rejeitada sem tratamento'));

async function loadConfig() {
  const env = await loadEnv();
  const lookup = (k: string) => env[k];
  configureLogger({ app: pkg.name, level: env.MCP_LOG_LEVEL, file: env.MCP_LOG_FILE });
  const path = await findConnectionsFile(lookup);
  const resolved = resolveConnections(parseConnectionsFile(await Bun.file(path).json(), lookup), lookup); // troque o 2º lookup por um secret manager
  for (const { password, config: c } of resolved) addSecrets(password, 'connectString' in c ? c.connectString : undefined, 'url' in c ? c.url : undefined, 'host' in c ? c.host : undefined);
  log.info('iniciando', { version: pkg.version, config: path, logFile: env.MCP_LOG_FILE });
  return { resolved, logSql: env.MCP_LOG_SQL !== 'false' };
}

const { resolved, logSql } = await loadConfig().catch(fatal('falha na configuração'));

for (const c of resolved) {
  if (c.missing.length) log.warn('conexão indisponível', { connection: c.name, type: c.config.type, missing: c.missing });
  else log.info('conexão pronta', { connection: c.name, type: c.config.type, readOnly: c.options.readOnly });
}

const service = new DatabaseService(new Map<string, Connection>(resolved.map((c) => [c.name, {
  info: { name: c.name, type: c.config.type, readOnly: c.options.readOnly, missing: c.missing },
  create: () => createAdapter(c),
}])));

let closing = false;
const shutdown = (reason: string) => async () => {
  if (closing) return;
  closing = true;
  log.info('encerrando', { reason });
  await service.close().catch((e) => log.warn('erro ao fechar conexões', { error: e }));
  process.exit(0);
};
process.on('SIGINT', shutdown('SIGINT'));
process.on('SIGTERM', shutdown('SIGTERM'));
process.stdin.on('end', shutdown('stdin fechado')); // cliente MCP saiu

await startMcpServer(service, { name: pkg.name, version: pkg.version, logSql });
