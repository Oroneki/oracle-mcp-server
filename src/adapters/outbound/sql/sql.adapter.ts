import { SQL } from 'bun';
import type { QueryResult } from '../../../core/domain/query.ts';
import type { DatabasePort } from '../../../core/ports/database.port.ts';
import { redact } from '../shared/redact.ts';
import { splitTable } from '../shared/split-table.ts';
import type { SqlConfig } from './sql.config.ts';
import { dialects } from './sql.dialects.ts';

type Rows = Record<string, unknown>[];

/** Bun.SQL devolve os nomes das colunas no resultado, mesmo sem linhas; o fallback cobre versões sem `columns`. */
export const columnsOf = (rows: Rows & { columns?: { name: string }[] | null }) =>
  rows.columns?.map((c) => c.name) ?? Object.keys(rows[0] ?? {});

/** Postgres e MySQL pelo Bun.SQL nativo (sem dependência extra). */
export class SqlAdapter implements DatabasePort {
  private sql?: SQL;
  private readonly dialect;

  constructor(private readonly config: SqlConfig) {
    this.dialect = dialects[config.adapter];
  }

  query = (text: string) => this.run((db) => db.unsafe(text));
  listTables = (schema?: string) => this.run((db) => db.unsafe(this.dialect.listTables, [schema ?? null]));

  describeTable(table: string) {
    const [schema, name] = splitTable(table);
    return this.run((db) => db.unsafe(this.dialect.describeTable, [schema ?? null, name]));
  }

  async close() {
    await this.sql?.close();
  }

  private async run(fn: (db: SQL) => Promise<Rows>): Promise<QueryResult> {
    const { adapter, host, port, database, username, password, pool, options } = this.config;
    const { readOnly, timeoutMs, maxRows } = options;
    try {
      this.sql ??= new SQL({ adapter, hostname: host, port, database, username, password, max: pool.max, connectionTimeout: Math.ceil(timeoutMs / 1000) });
      const db = await this.sql.reserve();
      try {
        for (const stmt of this.dialect.start(readOnly, timeoutMs)) await db.unsafe(stmt);
        const rows = await fn(db);
        await db.unsafe(readOnly ? 'rollback' : 'commit');
        // shortcut: busca tudo e corta em maxRows; Bun.SQL não lê em partes, usar DECLARE CURSOR (só Postgres) se aparecer consulta enorme.
        return { columns: columnsOf(rows), rows: [...rows].slice(0, maxRows) };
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
