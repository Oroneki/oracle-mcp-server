import { expect, test } from 'bun:test';
import { OracleAdapter, redact } from '../src/adapters/outbound/oracle/oracle.adapter.ts';

const cfg = { connectString: 'arma.exemplo.local:1521/ARMA', user: 'u', password: 's3cr3t' };

test('redact remove string de conexão, host e senha', () => {
  const msg = redact('NJS-503: falha em arma.exemplo.local:1521/ARMA (host arma.exemplo.local) senha s3cr3t', cfg);
  expect(msg).toBe('NJS-503: falha em *** (host ***) senha ***');
});

test('erro de conexão real chega sem o host', async () => {
  const db = new OracleAdapter({ ...cfg, connectString: '127.0.0.1:1/NADA' });
  const err = await db.query('select 1 from dual').catch((e: Error) => e);
  expect((err as Error).message).toMatch(/NJS-/);
  expect((err as Error).message).not.toContain('127.0.0.1');
}, 30_000);
