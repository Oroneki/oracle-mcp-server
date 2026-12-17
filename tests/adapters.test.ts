import { pgPlanSteps } from '../src/adapters/outbound/sql/sql.dialects.ts';
import { expect, test } from 'bun:test';
import { ClickHouseAdapter } from '../src/adapters/outbound/clickhouse/clickhouse.adapter.ts';
import { OracleAdapter } from '../src/adapters/outbound/oracle/oracle.adapter.ts';
import { redact } from '../src/adapters/outbound/shared/redact.ts';
import { splitTable } from '../src/adapters/outbound/shared/split-table.ts';
import { SqlAdapter } from '../src/adapters/outbound/sql/sql.adapter.ts';

const options = { maxRows: 10, timeoutMs: 5000, readOnly: true };
const pool = { min: 0, max: 1 };

test('redact troca segredos por ***', () => {
  expect(redact('falha em db.local:1521/X senha s3cr3t', ['db.local:1521/X', 's3cr3t', undefined, 'ab'])).toBe('falha em *** senha ***');
});

test('splitTable separa schema.tabela', () => {
  expect(splitTable('VENDAS.PESSOA')).toEqual(['VENDAS', 'PESSOA']);
  expect(splitTable('pessoa')).toEqual([undefined, 'pessoa']);
});

const errorOf = (p: Promise<unknown>) => p.then(() => new Error('não falhou'), (e: Error) => e);

// Host inexistente: o erro precisa chegar sem 127.0.0.1
const cases: [string, () => Promise<unknown>][] = [
  ['oracle', () => new OracleAdapter({ connectString: '127.0.0.1:1/NADA', user: 'u', password: 'p', pool, options }).query('select 1 from dual')],
  ['clickhouse', () => new ClickHouseAdapter({ url: 'http://127.0.0.1:1', username: 'u', password: 'p', pool, options }).query('select 1')],
  ['postgres', () => new SqlAdapter({ adapter: 'postgres', host: '127.0.0.1', port: 1, database: 'd', username: 'u', password: 'p', pool, options }).query('select 1')],
  ['mysql', () => new SqlAdapter({ adapter: 'mysql', host: '127.0.0.1', port: 1, database: 'd', username: 'u', password: 'p', pool, options }).query('select 1')],
];
for (const [name, run] of cases) {
  test(`erro de conexão ${name} chega sem o host`, async () => {
    const e = await errorOf(run());
    expect(e.message).not.toBe('não falhou');
    expect(e.message).not.toContain('127.0.0.1');
  }, 30_000);
}

test('columnsOf usa os metadados do Bun.SQL e cai para as chaves da 1ª linha', async () => {
  const { columnsOf } = await import('../src/adapters/outbound/sql/sql.adapter.ts');
  expect(columnsOf(Object.assign([], { columns: [{ name: 'id' }, { name: 'nome' }] }))).toEqual(['id', 'nome']);
  expect(columnsOf([{ a: 1, b: 2 }])).toEqual(['a', 'b']);
});

test('pgPlanSteps percorre o plano e marca Seq Scan', () => {
  const plan = { 'Node Type': 'Hash Join', 'Plan Rows': 10, Plans: [
    { 'Node Type': 'Seq Scan', 'Relation Name': 'notas', Schema: 'app', 'Plan Rows': 900 },
    { 'Node Type': 'Hash', 'Plan Rows': 5, Plans: [{ 'Node Type': 'Index Scan', 'Relation Name': 'uf', Schema: 'app', 'Plan Rows': 5 }] },
  ] };
  expect(pgPlanSteps(plan)).toEqual([{ table: 'app.notas', rows: 900, fullScan: true }, { table: 'app.uf', rows: 5, fullScan: false }]);
});
