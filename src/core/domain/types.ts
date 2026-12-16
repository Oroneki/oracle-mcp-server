export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
}

export interface ConnectionInfo {
  name: string;
  type: string;
  missing: string[]; // envs de credencial ausentes
}
