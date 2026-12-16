import type { QueryOptions } from '../../../core/domain/query.ts';

export interface ClickHouseConfig {
  url: string;
  username: string;
  password: string;
  pool: { max: number };
  options: QueryOptions;
}
