import { ClickHouseAdapter } from '../adapters/outbound/clickhouse/clickhouse.adapter.ts';
import { OracleAdapter } from '../adapters/outbound/oracle/oracle.adapter.ts';
import { SqlAdapter } from '../adapters/outbound/sql/sql.adapter.ts';
import type { ResolvedConnection } from '../config/connections/resolve.ts';
import type { DatabasePort } from '../core/ports/database.port.ts';

// Tipos de banco suportados. Conexão nova de um tipo daqui = só editar o connections.json.
export function createAdapter({ config: cfg, user = '', password = '', options, pool }: ResolvedConnection): DatabasePort {
  switch (cfg.type) {
    case 'oracle': return new OracleAdapter({ connectString: cfg.connectString, user, password, pool, options });
    case 'clickhouse': return new ClickHouseAdapter({ url: cfg.url, username: user, password, pool, options });
    case 'postgres':
    case 'mysql': return new SqlAdapter({ adapter: cfg.type, host: cfg.host, port: cfg.port, database: cfg.database, username: user, password, pool, options });
  }
}
