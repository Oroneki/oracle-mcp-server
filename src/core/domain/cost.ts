/** Um acesso a tabela no plano do banco, no formato comum a todos os adapters. */
export interface PlanStep {
  table: string;
  rows: number; // linhas estimadas que o banco vai ler
  fullScan: boolean; // leitura completa, sem índice
}

const fmt = (n: number) => Math.round(n).toLocaleString('pt-BR');

/** Avisos (não bloqueiam) para acessos que leem `warnRows` linhas ou mais. */
export function costWarnings(steps: PlanStep[], warnRows: number): string[] {
  const msgs = steps.filter((s) => s.rows >= warnRows).map((s) => s.fullScan
    ? `Leitura completa de ${s.table} sem índice: ~${fmt(s.rows)} linhas. Filtre por coluna indexada ou restrinja a consulta.`
    : `${s.table}: ~${fmt(s.rows)} linhas estimadas na leitura.`);
  return [...new Set(msgs)];
}
