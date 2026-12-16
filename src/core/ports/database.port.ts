import type { PlanStep } from '../domain/cost.ts';
import type { QueryResult } from '../domain/query.ts';

export interface DatabasePort {
  query(sql: string): Promise<QueryResult>;
  explain(sql: string): Promise<PlanStep[]>; // plano estimado, sem executar a consulta
  listTables(schema?: string): Promise<QueryResult>;
  describeTable(table: string): Promise<QueryResult>; // aceita "schema.tabela"
  close(): Promise<void>;
}
