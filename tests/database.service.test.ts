import { expect, test } from 'bun:test';
import { DatabaseService } from '../src/core/services/database.service.ts';

const fake = { query: async (sql: string) => ({ columns: ['sql'], rows: [{ sql }] }), close: async () => {} };

test('service roteia pela conexão e cria o adapter uma vez só', async () => {
  let created = 0;
  const svc = new DatabaseService(new Map([
    ['ok', { info: { name: 'ok', type: 'fake', missing: [] }, create: () => (created++, fake) }],
    ['semsenha', { info: { name: 'semsenha', type: 'fake', missing: ['X_PWD'] }, create: () => fake }],
  ]));
  expect((await svc.query('ok', 'select 1')).rows).toEqual([{ sql: 'select 1' }]);
  await svc.query('ok', 'select 2');
  expect(created).toBe(1);
  expect(() => svc.query('semsenha', 'x')).toThrow('X_PWD');
  expect(() => svc.query('nada', 'x')).toThrow('desconhecida');
});
