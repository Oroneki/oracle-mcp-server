import type { DatabasePort } from '../../../core/ports/database.port.ts';

export interface OracleConfig { connectString: string; user: string; password: string; libDir?: string }

export class OracleAdapter implements DatabasePort {
  constructor(readonly config: OracleConfig) {}
  query(): never { throw new Error('Adapter Oracle ainda não implementado'); }
  async close() {}
}
