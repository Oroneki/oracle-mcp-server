import { expect, test } from 'bun:test';
import { costWarnings } from '../src/core/domain/cost.ts';
import { assertReadOnly } from '../src/core/domain/read-only.ts';
import { DatabaseService } from '../src/core/services/database.service.ts';

const result = { columns: [], rows: [] };
const plan = [{ table: 'app.notas', rows: 500_000, fullScan: true }, { table: 'app.uf', rows: 27, fullScan: false }];
const fake = { query: async (sql: string) => ({ columns: ['sql'], rows: [{ sql }] }), explain: async () => plan, listTables: async () => result, describeTable: async () => result, close: async () => {} };
const info = (name: string, readOnly = true, missing: string[] = [], confirmRows = 0) => ({ name, type: 'fake', readOnly, missing, confirmRows });

test('service roteia pela conexão e cria o adapter uma vez só', async () => {
  let created = 0;
  const svc = new DatabaseService(new Map([
    ['ok', { info: info('ok'), create: () => (created++, fake) }],
    ['semsenha', { info: info('semsenha', true, ['X_PWD']), create: () => fake }],
  ]));
  expect(await svc.query('ok', 'select 1')).toMatchObject({ rows: [{ sql: 'select 1' }] });
  await svc.listTables('ok');
  expect(created).toBe(1);
  expect(svc.query('semsenha', 'select 1')).rejects.toThrow('X_PWD');
  expect(svc.query('nada', 'select 1')).rejects.toThrow('desconhecida');
});

test('conexão somente leitura barra escrita; readOnly=false deixa passar', async () => {
  const svc = new DatabaseService(new Map([['ro', { info: info('ro'), create: () => fake }], ['rw', { info: info('rw', false), create: () => fake }]]));
  expect(svc.query('ro', 'delete from t')).rejects.toThrow('somente leitura');
  expect(await svc.query('rw', 'delete from t')).toMatchObject({ rows: [{ sql: 'delete from t' }] });
});

test('assertReadOnly', () => {
  for (const ok of ['select 1 from dual', '  WITH x AS (select 1) select * from x;', "select ';' from dual", '-- delete; drop\nselect 1', '/* drop */ select 1', 'show tables', 'explain select 1'])
    expect(() => assertReadOnly(ok)).not.toThrow();
  for (const bad of ['delete from t', 'select 1; delete from t', 'select 1;drop table t;', '/* select */ drop table t', 'begin delete from t; end;', "update t set a = 'select'"])
    expect(() => assertReadOnly(bad)).toThrow();
});

test('custo alto não executa sem confirmação; com confirmação executa; explain falho não bloqueia', async () => {
  let ran = 0;
  const counting = { ...fake, query: async (sql: string) => (ran++, fake.query(sql)) };
  const svc = new DatabaseService(new Map([
    ['w', { info: info('w', true, [], 100_000), create: () => counting }],
    ['off', { info: info('off'), create: () => counting }],
    ['erro', { info: info('erro', true, [], 1), create: () => ({ ...counting, explain: async () => { throw new Error('sem PLAN_TABLE'); } }) }],
  ]));
  expect(await svc.query('w', '/* x */ select * from app.notas')).toEqual({
    confirm: ['Leitura completa de app.notas sem índice: ~500.000 linhas. Filtre por coluna indexada ou restrinja a consulta.'],
  });
  expect(ran).toBe(0);
  expect(await svc.query('w', 'select * from app.notas', true)).toMatchObject({ rows: [{ sql: 'select * from app.notas' }] });
  for (const [conn, sql] of [['w', 'show tables'], ['off', 'select 1'], ['erro', 'select 1']] as const)
    expect(await svc.query(conn, sql)).toHaveProperty('rows'); // só SELECT/WITH, limite 0 desliga, explain falho segue
  expect(ran).toBe(4);
});

test('costWarnings: limite, índice e duplicatas', () => {
  expect(costWarnings([{ table: 't', rows: 99, fullScan: true }], 100)).toEqual([]);
  expect(costWarnings([{ table: 't', rows: 2000, fullScan: false }, { table: 't', rows: 2000, fullScan: false }], 100)).toEqual(['t: ~2.000 linhas estimadas na leitura.']);
});
