export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
}

/** Política aplicada pelo adapter em cada consulta. */
export interface QueryOptions {
  maxRows: number;
  timeoutMs: number;
  readOnly: boolean;
}

export interface ConnectionInfo {
  name: string;
  type: string;
  readOnly: boolean;
  missing: string[]; // envs de credencial ausentes
}
