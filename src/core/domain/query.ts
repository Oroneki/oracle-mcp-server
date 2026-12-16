export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  warnings?: string[]; // custo estimado alto: avisa, não impede
}

/** Política aplicada pelo adapter em cada consulta. */
export interface QueryOptions {
  maxRows: number;
  timeoutMs: number;
  readOnly: boolean;
}
