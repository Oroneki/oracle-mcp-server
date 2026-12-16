import type { DatabasePort } from '../../../core/ports/database.port.ts';

export interface ClickHouseConfig { url: string; username: string; password: string }

export class ClickHouseAdapter implements DatabasePort {
  constructor(readonly config: ClickHouseConfig) {}
  query(): never { throw new Error('Adapter ClickHouse ainda não implementado'); }
  async close() {}
}
