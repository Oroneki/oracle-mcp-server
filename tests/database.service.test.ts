import { expect, test } from 'bun:test';
import { assertReadOnly } from '../src/core/domain/read-only.ts';
import { DatabaseService } from '../src/core/services/database.service.ts';

const result = { columns: [], rows: [] };
const fake = { query: async (sql: string) => ({ columns: ['sql'], rows: [{ sql }] }), listTables: async () => result, describeTable: async () => result, close: async () => {} };
const info = (name: string, readOnly = true, missing: string[] = []) => ({ name, type: 'fake', readOnly, missing });

test('service roteia pela conexão e cria o adapter uma vez só', async () => {
  let created = 0;
  const svc = new DatabaseService(new Map([
    ['ok', { info: info('ok'), create: () => (created++, fake) }],
    ['semsenha', { info: info('semsenha', true, ['X_PWD']), create: () => fake }],
  ]));
  expect((await svc.query('ok', 'select 1')).rows).toEqual([{ sql: 'select 1' }]);
  await svc.listTables('ok');
  expect(created).toBe(1);
  expect(svc.query('semsenha', 'select 1')).rejects.toThrow('X_PWD');
  expect(svc.query('nada', 'select 1')).rejects.toThrow('desconhecida');
});

test('conexão somente leitura barra escrita; readOnly=false deixa passar', async () => {
  const svc = new DatabaseService(new Map([['ro', { info: info('ro'), create: () => fake }], ['rw', { info: info('rw', false), create: () => fake }]]));
  expect(svc.query('ro', 'delete from t')).rejects.toThrow('somente leitura');
  expect((await svc.query('rw', 'delete from t')).rows).toEqual([{ sql: 'delete from t' }]);
});

test('assertReadOnly', () => {
  for (const ok of ['select 1 from dual', '  WITH x AS (select 1) select * from x;', "select ';' from dual", '-- delete; drop\nselect 1', '/* drop */ select 1', 'show tables', 'explain select 1'])
    expect(() => assertReadOnly(ok)).not.toThrow();
  for (const bad of ['delete from t', 'select 1; delete from t', 'select 1;drop table t;', '/* select */ drop table t', 'begin delete from t; end;', "update t set a = 'select'"])
    expect(() => assertReadOnly(bad)).toThrow();
});
