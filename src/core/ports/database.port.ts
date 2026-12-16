import type { QueryResult } from '../domain/types.ts';

export interface DatabasePort {
  query(sql: string): Promise<QueryResult>;
  listTables(schema?: string): Promise<QueryResult>;
  describeTable(table: string): Promise<QueryResult>; // aceita "schema.tabela"
  close(): Promise<void>;
}
