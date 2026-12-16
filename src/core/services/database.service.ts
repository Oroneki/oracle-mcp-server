import type { ConnectionInfo } from '../domain/types.ts';
import type { DatabasePort } from '../ports/database.port.ts';

export interface Connection {
  info: ConnectionInfo;
  create: () => DatabasePort; // lazy: só conecta no primeiro uso
}

export class DatabaseService {
  private readonly open = new Map<string, DatabasePort>();

  constructor(private readonly connections: Map<string, Connection>) {}

  list = () => [...this.connections.values()].map((c) => c.info);

  query(name: string, sql: string) {
    const conn = this.connections.get(name);
    if (!conn) throw new Error(`Conexão desconhecida: ${name}`);
    if (conn.info.missing.length) throw new Error(`Conexão ${name} sem credenciais: falta ${conn.info.missing.join(', ')}`);
    if (!this.open.has(name)) this.open.set(name, conn.create());
    return this.open.get(name)!.query(sql);
  }

  close = () => Promise.all([...this.open.values()].map((db) => db.close()));
}
