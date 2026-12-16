import type { QueryOptions } from '../../../core/domain/query.ts';

export interface OracleConfig {
  connectString: string;
  user: string;
  password: string;
  pool: { min: number; max: number };
  options: QueryOptions;
}
