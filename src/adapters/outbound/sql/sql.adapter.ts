import { SQL } from 'bun';
import type { QueryOptions, QueryResult } from '../../../core/domain/types.ts';
import type { DatabasePort } from '../../../core/ports/database.port.ts';
import { redact, splitTable } from '../shared.ts';

export interface SqlConfig {
  adapter: 'postgres' | 'mysql';
  host: string;
  port?: number;
  database: string;
  username: string;
  password: string;
  pool: { max: number };
  options: QueryOptions;
}

/** Postgres e MySQL pelo Bun.SQL nativo (sem dependência extra). */
export class SqlAdapter implements DatabasePort {
  private sql?: SQL;

  constructor(private readonly config: SqlConfig) {}

  query = (text: string) => this.run((db) => db.unsafe(text));

  listTables = (schema?: string) => this.run((db) => db.unsafe(
    `select table_schema, table_name, table_type from information_schema.tables
      where table_schema = coalesce(${this.param(1)}, ${this.currentSchema}) order by table_name`, [schema ?? null]));

  describeTable(table: string) {
    const [schema, name] = splitTable(table);
    return this.run((db) => db.unsafe(
      `select column_name, data_type, is_nullable, column_default from information_schema.columns
        where table_schema = coalesce(${this.param(1)}, ${this.currentSchema}) and table_name = ${this.param(2)} order by ordinal_position`, [schema ?? null, name]));
  }

  async close() {
    await this.sql?.close();
  }

  private get pg() { return this.config.adapter === 'postgres'; }
  private get currentSchema() { return this.pg ? 'current_schema()' : 'database()'; }
  private param(n: number) { return this.pg ? `$${n}::text` : '?'; }

  private async run(fn: (db: SQL) => Promise<Record<string, unknown>[]>): Promise<QueryResult> {
    const { adapter, host, port, database, username, password, pool, options } = this.config;
    const { readOnly, timeoutMs, maxRows } = options;
    try {
      this.sql ??= new SQL({ adapter, hostname: host, port, database, username, password, max: pool.max, connectionTimeout: Math.ceil(timeoutMs / 1000) });
      const db = await this.sql.reserve();
      try {
        // 2ª barreira: transação read only no próprio banco + timeout por consulta
        if (!this.pg) await db.unsafe(`set session max_execution_time = ${Number(timeoutMs)}`);
        await db.unsafe(this.pg ? `begin${readOnly ? ' read only' : ''}` : `start transaction${readOnly ? ' read only' : ''}`);
        if (this.pg) await db.unsafe(`set local statement_timeout = ${Number(timeoutMs)}`);
        const rows = await fn(db);
        await db.unsafe(readOnly ? 'rollback' : 'commit');
        // shortcut: busca tudo e corta em maxRows; usar cursor se aparecer consulta enorme. Sem linhas = sem nomes de coluna.
        return { columns: Object.keys(rows[0] ?? {}), rows: [...rows].slice(0, maxRows) };
      } catch (e) {
        await db.unsafe('rollback').catch(() => {});
        throw e;
      } finally {
        await db.release();
      }
    } catch (e) {
      throw new Error(redact((e as Error).message, [host, password]));
    }
  }
}
