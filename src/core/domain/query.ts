export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
}

/** Consulta não executada: o custo estimado passou do limite e falta o usuário confirmar. */
export interface CostConfirmation {
  confirm: string[]; // avisos para mostrar ao usuário
}

export const needsConfirmation = (r: unknown): r is CostConfirmation => Array.isArray((r as CostConfirmation)?.confirm);

/** Política aplicada pelo adapter em cada consulta. */
export interface QueryOptions {
  maxRows: number;
  timeoutMs: number;
  readOnly: boolean;
}
