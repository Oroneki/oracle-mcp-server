// bun run ping: SELECT 1 em cada conexão do connections.json, com o mesmo startup do servidor (envs, driver, log).
import pkg from '../package.json' with { type: 'json' };
import { createAdapter, initDrivers } from '../src/bootstrap/adapter-factory.ts';
import { loadConfig } from '../src/bootstrap/load-config.ts';

const { resolved, oracleLibDir } = await loadConfig(pkg);
await initDrivers(resolved, { oracleLibDir });

const results = await Promise.all(resolved.map(async (c) => {
  if (c.missing.length) return { conexao: c.name, status: 'sem credencial', detalhe: c.missing.join(', ') };
  const db = createAdapter(c);
  const started = performance.now();
  try {
    await db.query(c.config.type === 'oracle' ? 'select 1 from dual' : 'select 1');
    return { conexao: c.name, status: 'ok', detalhe: `${Math.round(performance.now() - started)} ms` };
  } catch (e) {
    return { conexao: c.name, status: 'erro', detalhe: (e as Error).message.split('\n')[0] };
  } finally {
    await db.close().catch(() => {});
  }
}));
console.table(results);
process.exit(results.some((r) => r.status !== 'ok') ? 1 : 0);
