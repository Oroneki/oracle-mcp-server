import { log } from '../../../shared/logger.ts';

/** Envolve uma tool: uma linha de auditoria por chamada, com conexão, SQL, duração, linhas e erro. */
export function audited<A extends Record<string, unknown>>(tool: string, logSql: boolean, fn: (args: A) => Promise<unknown>) {
  return async (args: A) => {
    const started = performance.now();
    const ms = () => Math.round(performance.now() - started);
    const fields = { tool, connection: args.connection, ...(logSql && args.sql ? { sql: String(args.sql).slice(0, 4000) } : {}) };
    try {
      const result = await fn(args);
      log.info('tool ok', { ...fields, ms: ms(), rows: (result as { rows?: unknown[] })?.rows?.length });
      return result;
    } catch (e) {
      log.warn('tool falhou', { ...fields, ms: ms(), error: e });
      throw e;
    }
  };
}
