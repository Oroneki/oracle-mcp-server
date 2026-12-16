import type { Connection } from '../domain/connection.ts';
import { assertReadOnly } from '../domain/read-only.ts';
import type { DatabasePort } from '../ports/database.port.ts';

export class DatabaseService {
  private readonly open = new Map<string, DatabasePort>();

  constructor(private readonly connections: Map<string, Connection>) {}

  list = () => [...this.connections.values()].map((c) => c.info);

  async query(name: string, sql: string) {
    const { info, db } = this.get(name);
    if (info.readOnly) assertReadOnly(sql);
    return db.query(sql);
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
