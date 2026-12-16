import oracledb from 'oracledb';
import type { QueryOptions, QueryResult } from '../../../core/domain/types.ts';
import type { DatabasePort } from '../../../core/ports/database.port.ts';
import { redact, splitTable } from '../shared.ts';

export interface OracleConfig { connectString: string; user: string; password: string; pool: { min: number; max: number }; options: QueryOptions }

oracledb.fetchAsString = [oracledb.CLOB];

/** Modo Thin (padrão do oracledb): sem Instant Client, funciona dentro do .exe. */
export class OracleAdapter implements DatabasePort {
  private pool?: Promise<oracledb.Pool>;

  constructor(private readonly config: OracleConfig) {}

  query = (sql: string) => this.run(sql);

  listTables = (schema?: string) => this.run(
    `select owner, object_name as table_name, object_type from all_objects
      where object_type in ('TABLE', 'VIEW') and owner = nvl(upper(:s), user) order by object_name`, { s: schema ?? null });

  describeTable(table: string) {
    const [owner, name] = splitTable(table);
    return this.run(
      `select column_name, data_type, data_length, data_precision, data_scale, nullable from all_tab_columns
        where owner = nvl(upper(:o), user) and table_name in (:t, upper(:t)) order by column_id`, { o: owner ?? null, t: name });
  }

  async close() {
    if (this.pool) await (await this.pool).close(0);
  }

  private async run(sql: string, binds: oracledb.BindParameters = {}): Promise<QueryResult> {
    const { options, pool, ...login } = this.config;
    try {
      this.pool ??= oracledb.createPool({ ...login, poolMin: pool.min, poolMax: pool.max });
      const conn = await (await this.pool).getConnection();
      try {
        conn.callTimeout = options.timeoutMs;
        if (options.readOnly) await conn.execute('set transaction read only'); // 2ª barreira: o banco recusa DML
        const r = await conn.execute<Record<string, unknown>>(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT, maxRows: options.maxRows });
        return { columns: r.metaData?.map((m) => m.name) ?? [], rows: r.rows ?? [] };
      } finally {
        await conn.rollback().catch(() => {}); // encerra a transação read only; nada é gravado
        await conn.close();
      }
    } catch (e) {
      if (this.pool && /NJS-5|ORA-12/.test((e as Error).message)) this.pool = undefined; // falha de rede/listener: recria o pool na próxima
      throw new Error(redact((e as Error).message, [login.connectString, login.password, login.connectString.replace(/^.*@/, '').split(/[:/]/)[0]]));
    }
  }
}
