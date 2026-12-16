import type { QueryOptions } from '../../../core/domain/query.ts';

export interface SqlConfig {
  adapter: 'postgres' | 'mysql';
  host: string;
  port?: number;
  database: string;
  username: string;
  password: string;
  pool: { max: number };
  options: QueryOptions;
}
