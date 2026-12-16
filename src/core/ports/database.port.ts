import type { QueryResult } from '../domain/types.ts';

export interface DatabasePort {
  query(sql: string): Promise<QueryResult>;
  close(): Promise<void>;
}
