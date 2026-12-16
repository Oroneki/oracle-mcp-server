import { ClickHouseLogLevel, createClient, type ClickHouseClient } from '@clickhouse/client';
import type { QueryOptions, QueryResult } from '../../../core/domain/types.ts';
import type { DatabasePort } from '../../../core/ports/database.port.ts';
import { redact, splitTable } from '../shared.ts';

export interface ClickHouseConfig { url: string; username: string; password: string; pool: { max: number }; options: QueryOptions }

export class ClickHouseAdapter implements DatabasePort {
  private client?: ClickHouseClient;

  constructor(private readonly config: ClickHouseConfig) {}

  query = (sql: string) => this.run(sql);

  listTables = (schema?: string) => this.run(
    `SELECT database, name AS table_name, engine FROM system.tables
      WHERE database = if({db:String} = '', currentDatabase(), {db:String}) ORDER BY name`, { db: schema ?? '' });

  describeTable(table: string) {
    const [db, name] = splitTable(table);
    return this.run(
      `SELECT name, type, default_kind, default_expression, comment FROM system.columns
        WHERE database = if({db:String} = '', currentDatabase(), {db:String}) AND table = {t:String} ORDER BY position`, { db: db ?? '', t: name });
  }

  async close() {
    await this.client?.close();
  }

  private async run(sql: string, params: Record<string, unknown> = {}): Promise<QueryResult> {
    const { url, username, password, pool, options } = this.config;
    try {
      // log OFF: o logger do client imprime a URL no stderr
      this.client ??= createClient({ url, username, password, max_open_connections: pool.max, request_timeout: options.timeoutMs, log: { level: ClickHouseLogLevel.OFF } });
      const r = await this.client.query({
        query: sql,
        query_params: params,
        format: 'JSON',
        clickhouse_settings: {
          max_result_rows: String(options.maxRows),
          result_overflow_mode: 'break',
          max_execution_time: Math.ceil(options.timeoutMs / 1000),
          ...(options.readOnly && { readonly: '2' }), // 2ª barreira; 2 (não 1) para ainda aceitar os settings acima
        },
      });
      const { meta, data } = await r.json<Record<string, unknown>>();
      return { columns: meta?.map((m) => m.name) ?? [], rows: data.slice(0, options.maxRows) }; // 'break' para no fim do bloco, pode passar um pouco
    } catch (e) {
      throw new Error(redact((e as Error).message, [url, password, URL.canParse(url) ? new URL(url).hostname : undefined]));
    }
  }
}
