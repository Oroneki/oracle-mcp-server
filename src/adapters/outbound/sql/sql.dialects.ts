import type { SQL } from 'bun';
import type { PlanStep } from '../../../core/domain/cost.ts';

/** O que muda entre Postgres e MySQL; o resto do adapter é igual. */
export interface Dialect {
  /** Abre a transação (read only = 2ª barreira) e aplica o timeout por consulta. */
  start(readOnly: boolean, timeoutMs: number): string[];
  listTables: string;
  describeTable: string;
  explain(db: SQL, sql: string): Promise<PlanStep[]>;
}

const listTables = (param: (n: number) => string, current: string) => `
  select table_schema, table_name, table_type from information_schema.tables
   where table_schema = coalesce(${param(1)}, ${current})
   order by table_name`;

const describeTable = (param: (n: number) => string, current: string) => `
  select column_name, data_type, is_nullable, column_default from information_schema.columns
   where table_schema = coalesce(${param(1)}, ${current}) and table_name = ${param(2)}
   order by ordinal_position`;

type PgNode = { 'Node Type': string; 'Relation Name'?: string; Schema?: string; 'Plan Rows': number; Plans?: PgNode[] };

/** Acessos a tabela do EXPLAIN (FORMAT JSON, VERBOSE) do Postgres. */
export function pgPlanSteps(node: PgNode): PlanStep[] {
  const own = node['Relation Name']
    ? [{ table: `${node.Schema ?? ''}.${node['Relation Name']}`.replace(/^\./, ''), rows: node['Plan Rows'], fullScan: node['Node Type'] === 'Seq Scan' }]
    : [];
  return [...own, ...(node.Plans ?? []).flatMap(pgPlanSteps)];
}

async function pgExplain(db: SQL, sql: string) {
  const [row] = await db.unsafe(`explain (format json, verbose) ${sql}`);
  const raw = row['QUERY PLAN'];
  const steps = pgPlanSteps((typeof raw === 'string' ? JSON.parse(raw) : raw)[0].Plan);
  // Seq Scan: o plano traz as linhas que sobram do filtro; o custo é o tamanho da tabela (reltuples, -1 sem ANALYZE)
  for (const s of steps.filter((s) => s.fullScan)) {
    const [t] = await db.unsafe('select reltuples::float8 as n from pg_class where oid = to_regclass($1)', [s.table]);
    s.rows = Math.max(s.rows, Number(t?.n ?? 0));
  }
  return steps;
}

/** EXPLAIN tabular do MySQL: type ALL = leitura completa; rows = linhas examinadas. */
async function myExplain(db: SQL, sql: string): Promise<PlanStep[]> {
  const rows: Record<string, unknown>[] = await db.unsafe(`explain ${sql}`);
  return rows.filter((r) => r.table).map((r) => ({ table: String(r.table), rows: Number(r.rows ?? 0), fullScan: r.type === 'ALL' }));
}

const pgParam = (n: number) => `$${n}::text`;
const myParam = () => '?';

export const dialects: Record<'postgres' | 'mysql', Dialect> = {
  postgres: {
    start: (ro, ms) => [`begin${ro ? ' read only' : ''}`, `set local statement_timeout = ${Number(ms)}`],
    listTables: listTables(pgParam, 'current_schema()'),
    describeTable: describeTable(pgParam, 'current_schema()'),
    explain: pgExplain,
  },
  mysql: {
    start: (ro, ms) => [`set session max_execution_time = ${Number(ms)}`, `start transaction${ro ? ' read only' : ''}`],
    listTables: listTables(myParam, 'database()'),
    describeTable: describeTable(myParam, 'database()'),
    explain: myExplain,
  },
};
