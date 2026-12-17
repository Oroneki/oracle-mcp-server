import { log } from '../../shared/logger.ts';
import type { Connection, ConnectionInfo } from '../domain/connection.ts';
import { costWarnings } from '../domain/cost.ts';
import type { CostConfirmation, QueryResult } from '../domain/query.ts';
import { assertReadOnly, stripSql } from '../domain/read-only.ts';
import type { DatabasePort } from '../ports/database.port.ts';

export class DatabaseService {
  private readonly open = new Map<string, DatabasePort>();

  constructor(private readonly connections: Map<string, Connection>) {}

  list = () => [...this.connections.values()].map((c) => c.info);

  /** Custo estimado alto e sem `confirmed`: não executa, devolve os avisos para o usuário decidir. */
  async query(name: string, sql: string, confirmed = false): Promise<QueryResult | CostConfirmation> {
    const { info, db } = this.get(name);
    if (info.readOnly) assertReadOnly(sql);
    if (!confirmed) {
      const confirm = await this.estimate(info, db, sql);
      if (confirm.length) return { confirm };
    }
    return db.query(sql);
  }

  /** EXPLAIN antes de executar; se o banco não deixar estimar, a consulta segue sem pedir confirmação. */
  private async estimate(info: ConnectionInfo, db: DatabasePort, sql: string) {
    if (!info.confirmRows || !/^(select|with)\b/i.test(stripSql(sql))) return [];
    try {
      const warnings = costWarnings(await db.explain(sql), info.confirmRows);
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
