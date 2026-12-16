import { expect, test } from 'bun:test';
import { ClickHouseAdapter } from '../src/adapters/outbound/clickhouse/clickhouse.adapter.ts';
import { OracleAdapter } from '../src/adapters/outbound/oracle/oracle.adapter.ts';
import { redact } from '../src/adapters/outbound/redact.ts';

test('redact troca segredos por ***', () => {
  expect(redact('falha em db.local:1521/X senha s3cr3t', ['db.local:1521/X', 's3cr3t', undefined, 'ab'])).toBe('falha em *** senha ***');
});

const errorOf = (p: Promise<unknown>) => p.then(() => new Error('não falhou'), (e: Error) => e);

test('erro de conexão Oracle chega sem o host', async () => {
  const e = await errorOf(new OracleAdapter({ connectString: '127.0.0.1:1/NADA', user: 'u', password: 'p', maxRows: 10, poolMax: 1 }).query('select 1 from dual'));
  expect(e.message).toMatch(/NJS-/);
  expect(e.message).not.toContain('127.0.0.1');
}, 30_000);

test('erro de conexão ClickHouse chega sem o host', async () => {
  const e = await errorOf(new ClickHouseAdapter({ url: 'http://127.0.0.1:1', username: 'u', password: 'p', maxRows: 10 }).query('select 1'));
  expect(e.message).not.toBe('não falhou');
  expect(e.message).not.toContain('127.0.0.1');
}, 30_000);
