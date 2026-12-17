import { findConnectionsFile, parseConnectionsFile } from '../config/connections/load.ts';
import { resolveConnections } from '../config/connections/resolve.ts';
import { loadEnv } from '../config/env/load-env.ts';
import { addSecrets, configureLogger, log } from '../shared/logger.ts';

export async function loadConfig(app: { name: string; version: string }) {
  const env = await loadEnv();
  const lookup = (k: string) => env[k];
  configureLogger({ app: app.name, level: env.MCP_LOG_LEVEL, file: env.MCP_LOG_FILE });

  const path = await findConnectionsFile(lookup);
  const resolved = resolveConnections(parseConnectionsFile(await Bun.file(path).json(), lookup), lookup); // troque o 2º lookup por um secret manager
  for (const { password, config: c } of resolved) {
    addSecrets(password, 'connectString' in c ? c.connectString : undefined, 'url' in c ? c.url : undefined, 'host' in c ? c.host : undefined);
  }

  log.info('iniciando', { version: app.version, config: path, logFile: env.MCP_LOG_FILE });
  for (const c of resolved) {
    if (c.missing.length) log.warn('conexão indisponível', { connection: c.name, type: c.config.type, missing: c.missing });
    else log.info('conexão pronta', { connection: c.name, type: c.config.type, readOnly: c.options.readOnly });
  }
  return { resolved, logSql: env.MCP_LOG_SQL !== 'false', oracleLibDir: env.ORACLE_LIB_DIR };
}
