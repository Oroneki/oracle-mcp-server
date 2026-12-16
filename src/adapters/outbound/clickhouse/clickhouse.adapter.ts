import { ClickHouseLogLevel, createClient, type ClickHouseClient } from '@clickhouse/client';
import type { QueryResult } from '../../../core/domain/types.ts';
import type { DatabasePort } from '../../../core/ports/database.port.ts';
import { redact } from '../redact.ts';

export interface ClickHouseConfig { url: string; username: string; password: string; maxRows: number }

export class ClickHouseAdapter implements DatabasePort {
  private client?: ClickHouseClient;

  constructor(private readonly config: ClickHouseConfig) {}

  async query(sql: string): Promise<QueryResult> {
    try {
      // log OFF: o logger do client imprime a URL no stderr
      this.client ??= createClient({ url: this.config.url, username: this.config.username, password: this.config.password, log: { level: ClickHouseLogLevel.OFF } });
      const r = await this.client.query({
        query: sql,
        format: 'JSON',
        clickhouse_settings: { max_result_rows: String(this.config.maxRows), result_overflow_mode: 'break' },
      });
      const { meta, data } = await r.json<Record<string, unknown>>();
      return { columns: meta?.map((m) => m.name) ?? [], rows: data.slice(0, this.config.maxRows) }; // 'break' para no fim do bloco, pode passar um pouco
    } catch (e) {
      const { url, password } = this.config;
      throw new Error(redact((e as Error).message, [url, password, URL.canParse(url) ? new URL(url).hostname : undefined]));
    }
  }

  async close() {
    await this.client?.close();
  }
}
