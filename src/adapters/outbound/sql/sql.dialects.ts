/** O que muda entre Postgres e MySQL; o resto do adapter é igual. */
export interface Dialect {
  /** Abre a transação (read only = 2ª barreira) e aplica o timeout por consulta. */
  start(readOnly: boolean, timeoutMs: number): string[];
  listTables: string;
  describeTable: string;
}

const listTables = (param: (n: number) => string, current: string) => `
  select table_schema, table_name, table_type from information_schema.tables
   where table_schema = coalesce(${param(1)}, ${current})
   order by table_name`;

const describeTable = (param: (n: number) => string, current: string) => `
  select column_name, data_type, is_nullable, column_default from information_schema.columns
   where table_schema = coalesce(${param(1)}, ${current}) and table_name = ${param(2)}
   order by ordinal_position`;

const pgParam = (n: number) => `$${n}::text`;
const myParam = () => '?';

export const dialects: Record<'postgres' | 'mysql', Dialect> = {
  postgres: {
    start: (ro, ms) => [`begin${ro ? ' read only' : ''}`, `set local statement_timeout = ${Number(ms)}`],
    listTables: listTables(pgParam, 'current_schema()'),
    describeTable: describeTable(pgParam, 'current_schema()'),
  },
  mysql: {
    start: (ro, ms) => [`set session max_execution_time = ${Number(ms)}`, `start transaction${ro ? ' read only' : ''}`],
    listTables: listTables(myParam, 'database()'),
    describeTable: describeTable(myParam, 'database()'),
  },
};
