import { log } from '../../shared/logger.ts';
import type { Connection, ConnectionInfo } from '../domain/connection.ts';
import { costWarnings } from '../domain/cost.ts';
import { assertReadOnly, stripSql } from '../domain/read-only.ts';
import type { DatabasePort } from '../ports/database.port.ts';

export class DatabaseService {
  private readonly open = new Map<string, DatabasePort>();

  constructor(private readonly connections: Map<string, Connection>) {}

  list = () => [...this.connections.values()].map((c) => c.info);

  async query(name: string, sql: string) {
    const { info, db } = this.get(name);
    if (info.readOnly) assertReadOnly(sql);
    const warnings = await this.estimate(info, db, sql);
    const result = await db.query(sql);
    return warnings.length ? { warnings, ...result } : result;
  }

  /** EXPLAIN antes de executar; se o banco não deixar estimar, a consulta segue sem aviso. */
  private async estimate(info: ConnectionInfo, db: DatabasePort, sql: string) {
    if (!info.warnRows || !/^(select|with)\b/i.test(stripSql(sql))) return [];
    try {
      const warnings = costWarnings(await db.explain(sql), info.warnRows);
      if (warnings.length) log.warn('consulta custosa', { connection: info.name, warnings });
      return warnings;
    } catch (e) {
      log.debug('explain falhou', { connection: info.name, error: (e as Error).message });
      return [];
    }
  }

  listTables = async (name: string, schema?: string) => this.get(name).db.listTables(schema);
  describeTable = async (name: string, table: string) => this.get(name).db.describeTable(table);

  close = () => Promise.all([...this.open.values()].map((db) => db.close()));

  private get(name: string) {
    const conn = this.connections.get(name);
    if (!conn) throw new Error(`Conexão desconhecida: ${name}`);
    if (conn.info.missing.length) throw new Error(`Conexão ${name} sem credenciais: falta ${conn.info.missing.join(', ')}`);
    if (!this.open.has(name)) this.open.set(name, conn.create());
    return { info: conn.info, db: this.open.get(name)! };
  }
}
