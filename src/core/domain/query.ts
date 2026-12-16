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
