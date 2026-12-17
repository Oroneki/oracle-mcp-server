import { ClickHouseAdapter } from '../adapters/outbound/clickhouse/clickhouse.adapter.ts';
import { OracleAdapter } from '../adapters/outbound/oracle/oracle.adapter.ts';
import { initOracleDriver } from '../adapters/outbound/oracle/oracle.driver.ts';
import { SqlAdapter } from '../adapters/outbound/sql/sql.adapter.ts';
import type { ResolvedConnection } from '../config/connections/resolve.ts';
import type { DatabasePort } from '../core/ports/database.port.ts';
import { log } from '../shared/logger.ts';

// Tipos de banco suportados. Conexão nova de um tipo daqui = só editar o connections.json.
export function createAdapter({ config: cfg, user = '', password = '', options, pool }: ResolvedConnection): DatabasePort {
  switch (cfg.type) {
    case 'oracle': return new OracleAdapter({ connectString: cfg.connectString, user, password, pool, options });
    case 'clickhouse': return new ClickHouseAdapter({ url: cfg.url, username: user, password, pool, options });
    case 'postgres':
    case 'mysql': return new SqlAdapter({ adapter: cfg.type, host: cfg.host, port: cfg.port, database: cfg.database, username: user, password, pool, options });
  }
}

/** Configuração global de driver, uma vez no startup, antes de qualquer conexão. */
export async function initDrivers(resolved: ResolvedConnection[], { oracleLibDir }: { oracleLibDir?: string }) {
  if (!resolved.some((c) => c.config.type === 'oracle')) return;
  try {
    log.info('driver oracle', await initOracleDriver(oracleLibDir));
  } catch (e) {
    // não derruba os outros bancos: segue em Thin, e quem precisa de Thick (ex.: NJS-116) falha com erro claro
    log.error('driver oracle: Instant Client não carregou, seguindo em Thin', { libDir: oracleLibDir, error: e });
    log.info('driver oracle', { mode: 'thin' });
  }
}
