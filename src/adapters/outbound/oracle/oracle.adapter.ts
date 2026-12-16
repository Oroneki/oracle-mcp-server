import oracledb from 'oracledb';
import type { PlanStep } from '../../../core/domain/cost.ts';
import type { QueryResult } from '../../../core/domain/query.ts';
import type { DatabasePort } from '../../../core/ports/database.port.ts';
import { redact } from '../shared/redact.ts';
import { splitTable } from '../shared/split-table.ts';
import type { OracleConfig } from './oracle.config.ts';
import { DESCRIBE_TABLE, EXPLAIN_STEPS, LIST_TABLES } from './oracle.queries.ts';

oracledb.fetchAsString = [oracledb.CLOB];

/** Modo Thin (padrão do oracledb): sem Instant Client, funciona dentro do .exe. */
export class OracleAdapter implements DatabasePort {
  private pool?: Promise<oracledb.Pool>;

  constructor(private readonly config: OracleConfig) {}

  query = (sql: string) => this.run(sql);
  listTables = (schema?: string) => this.run(LIST_TABLES, { s: schema ?? null });

  describeTable(table: string) {
    const [owner, name] = splitTable(table);
    return this.run(DESCRIBE_TABLE, { o: owner ?? null, t: name });
  }

  // fora da transação read only: o EXPLAIN PLAN grava na PLAN_TABLE (não executa a consulta); o rollback do fim apaga
  explain = (sql: string) => this.withConn(false, async (conn) => {
    const id = `mcp${Date.now()}`;
    await conn.execute(`explain plan set statement_id = '${id}' for ${sql}`);
    const r = await conn.execute<{ TBL: string; FULL_SCAN: number; N: number | null }>(EXPLAIN_STEPS, { id }, { outFormat: oracledb.OUT_FORMAT_OBJECT });
    return (r.rows ?? []).map((s): PlanStep => ({ table: s.TBL, rows: s.N ?? 0, fullScan: s.FULL_SCAN === 1 }));
  });

  async close() {
    if (this.pool) await (await this.pool).close(0);
  }

  private run(sql: string, binds: oracledb.BindParameters = {}): Promise<QueryResult> {
    const { maxRows, readOnly } = this.config.options;
    return this.withConn(readOnly, async (conn) => {
      const r = await conn.execute<Record<string, unknown>>(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT, maxRows });
      return { columns: r.metaData?.map((m) => m.name) ?? [], rows: r.rows ?? [] };
    });
  }

  private async withConn<T>(readOnly: boolean, fn: (conn: oracledb.Connection) => Promise<T>): Promise<T> {
    const { options, pool, ...login } = this.config;
    try {
      this.pool ??= oracledb.createPool({ ...login, poolMin: pool.min, poolMax: pool.max });
      const conn = await (await this.pool).getConnection();
      try {
        conn.callTimeout = options.timeoutMs;
        if (readOnly) await conn.execute('set transaction read only'); // 2ª barreira: o banco recusa DML
        return await fn(conn);
      } finally {
        await conn.rollback().catch(() => {}); // encerra a transação read only; nada é gravado
        await conn.close();
      }
    } catch (e) {
      if (this.pool && /NJS-5|ORA-12/.test((e as Error).message)) this.pool = undefined; // falha de rede/listener: recria o pool na próxima
      const host = login.connectString.replace(/^.*@/, '').split(/[:/]/)[0];
      throw new Error(redact((e as Error).message, [login.connectString, login.password, host]));
    }
  }
}
