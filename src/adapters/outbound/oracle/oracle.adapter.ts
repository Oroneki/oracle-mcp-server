import oracledb from 'oracledb';
import type { QueryResult } from '../../../core/domain/types.ts';
import type { DatabasePort } from '../../../core/ports/database.port.ts';
import { redact } from '../redact.ts';

export interface OracleConfig { connectString: string; user: string; password: string; maxRows: number; poolMax: number }

oracledb.fetchAsString = [oracledb.CLOB];

/** Modo Thin (padrão do oracledb): sem Instant Client, funciona dentro do .exe. */
export class OracleAdapter implements DatabasePort {
  private pool?: Promise<oracledb.Pool>;

  constructor(private readonly config: OracleConfig) {}

  async query(sql: string): Promise<QueryResult> {
    try {
      this.pool ??= oracledb.createPool({ connectString: this.config.connectString, user: this.config.user, password: this.config.password, poolMin: 0, poolMax: this.config.poolMax });
      const conn = await (await this.pool).getConnection();
      try {
        const r = await conn.execute<Record<string, unknown>>(sql, [], { outFormat: oracledb.OUT_FORMAT_OBJECT, maxRows: this.config.maxRows });
        return { columns: r.metaData?.map((m) => m.name) ?? [], rows: r.rows ?? [] };
      } finally {
        await conn.close();
      }
    } catch (e) {
      if (this.pool && /NJS-5|ORA-12/.test((e as Error).message)) this.pool = undefined; // falha de rede/listener: recria o pool na próxima
      const { connectString, password } = this.config;
      throw new Error(redact((e as Error).message, [connectString, password, connectString.replace(/^.*@/, '').split(/[:/]/)[0]]));
    }
  }

  async close() {
    if (this.pool) await (await this.pool).close(0);
  }
}
