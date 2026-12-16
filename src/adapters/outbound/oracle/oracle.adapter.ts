import oracledb from 'oracledb';
import type { QueryResult } from '../../../core/domain/types.ts';
import type { DatabasePort } from '../../../core/ports/database.port.ts';

export interface OracleConfig { connectString: string; user: string; password: string }

const MAX_ROWS = 1000; // protege o cliente MCP de respostas gigantes

oracledb.fetchAsString = [oracledb.CLOB];

/** Modo Thin (padrão do oracledb): sem Instant Client, funciona dentro do .exe. */
export class OracleAdapter implements DatabasePort {
  private pool?: Promise<oracledb.Pool>;

  constructor(private readonly config: OracleConfig) {}

  async query(sql: string): Promise<QueryResult> {
    try {
      this.pool ??= oracledb.createPool({ ...this.config, poolMin: 0, poolMax: 4 });
      const conn = await (await this.pool).getConnection();
      try {
        const r = await conn.execute<Record<string, unknown>>(sql, [], { outFormat: oracledb.OUT_FORMAT_OBJECT, maxRows: MAX_ROWS });
        return { columns: r.metaData?.map((m) => m.name) ?? [], rows: r.rows ?? [] };
      } finally {
        await conn.close();
      }
    } catch (e) {
      if (this.pool && /NJS-5|ORA-12/.test((e as Error).message)) this.pool = undefined; // falha de rede/listener: recria o pool na próxima
      throw new Error(redact((e as Error).message, this.config));
    }
  }

  async close() {
    if (this.pool) await (await this.pool).close(0);
  }
}

/** Erros do driver podem citar host/serviço; nunca devolvê-los ao cliente nem ao log. */
export function redact(message: string, { connectString, password }: OracleConfig): string {
  const host = connectString.replace(/^.*@/, '').split(/[:/]/)[0] ?? '';
  return [connectString, password, host].filter((s) => s.length > 2)
    .reduce((msg, secret) => msg.split(secret).join('***'), message);
}
