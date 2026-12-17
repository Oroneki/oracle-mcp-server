import type { QueryOptions } from '../../core/domain/query.ts';
import type { Lookup } from '../env/types.ts';
import type { ConnectionConfig, ConnectionsFile } from './schema.ts';

export interface ResolvedConnection {
  name: string;
  config: ConnectionConfig;
  user?: string;
  password?: string;
  missing: string[]; // nomes das envs ausentes, nunca valores
  options: QueryOptions;
  pool: { min: number; max: number };
  confirmRows: number;
}

/** Junta conexão + defaults e busca as credenciais em `secret` (env hoje, secret manager amanhã). */
export function resolveConnections({ defaults: d, connections }: ConnectionsFile, secret: Lookup): ResolvedConnection[] {
  return Object.entries(connections).map(([name, config]) => {
    const userEnv = config.userEnv ?? d.userEnv;
    const user = config.user ?? (userEnv ? secret(userEnv) : undefined);
    const password = secret(config.passwordEnv);
    const missing = [user ? null : (userEnv ?? 'user'), password ? null : config.passwordEnv].filter((m): m is string => !!m);
    return {
      name, config, user, password, missing,
      options: { maxRows: config.maxRows ?? d.maxRows, timeoutMs: config.queryTimeoutMs ?? d.queryTimeoutMs, readOnly: config.readOnly ?? d.readOnly },
      pool: { min: config.poolMin ?? d.poolMin, max: config.poolMax ?? d.poolMax },
      confirmRows: config.confirmRows ?? d.confirmRows,
    };
  });
}
