import { expect, test } from 'bun:test';
import { parseConnectionsFile } from '../src/config/connections/load.ts';
import { resolveConnections } from '../src/config/connections/resolve.ts';
import { parseDotenv } from '../src/config/env/dotenv.ts';

const lookupOf = (env: Record<string, string>) => (k: string) => env[k];
const raw = () => ({
  defaults: { userEnv: 'ORACLE_USERNAME' },
  connections: {
    arma: { type: 'oracle', connectString: 'h:1521/A', passwordEnv: 'ORACLE_ARMA_PWD' } as Record<string, unknown>,
    dl: { type: 'oracle', connectString: 'h:1521/D', userEnv: 'DL_USER', passwordEnv: 'DL_PWD' } as Record<string, unknown>,
    ch: { type: 'clickhouse', url: 'http://h:8123', user: 'leitor', passwordEnv: 'CH_PWD' } as Record<string, unknown>,
  },
});
const resolve = (r: unknown, env: Record<string, string> = {}) => resolveConnections(parseConnectionsFile(r, lookupOf(env)), lookupOf(env));

test('usuário padrão, sobrescrita por conexão e envs ausentes', () => {
  const [arma, dl, ch] = resolve(raw(), { ORACLE_USERNAME: 'padrao', ORACLE_ARMA_PWD: 'x', DL_USER: 'outro', CH_PWD: 'y' });
  expect([arma!.user, arma!.missing]).toEqual(['padrao', []]);
  expect([dl!.user, dl!.missing]).toEqual(['outro', ['DL_PWD']]);
  expect([ch!.user, ch!.missing]).toEqual(['leitor', []]);
});

test('opções: padrão do schema, defaults e por conexão', () => {
  const r = raw() as any;
  r.defaults.maxRows = 50;
  r.connections.arma = { ...r.connections.arma, maxRows: 5, poolMax: 2, readOnly: false, queryTimeoutMs: 100 };
  const [arma, dl] = resolve(r);
  expect([arma!.options, arma!.pool]).toEqual([{ maxRows: 5, timeoutMs: 100, readOnly: false }, { min: 0, max: 2 }]);
  expect([dl!.options, dl!.pool]).toEqual([{ maxRows: 50, timeoutMs: 30_000, readOnly: true }, { min: 0, max: 4 }]);
});

test('sobrescrita por env: MCP_DEFAULT_<CAMPO>, MCP_<CONEXAO>_<CAMPO> e booleanos em texto', () => {
  const [arma, , ch] = resolve(raw(), { MCP_DEFAULT_MAXROWS: '20', MCP_CH_MAXROWS: '7', MCP_ARMA_CONNECTSTRING: 'outro:1521/A', MCP_ARMA_READONLY: 'false' });
  expect(arma!.config).toMatchObject({ connectString: 'outro:1521/A' });
  expect([arma!.options.maxRows, arma!.options.readOnly, ch!.options.maxRows, ch!.options.readOnly]).toEqual([20, false, 7, true]);
});

test('${VAR} nos valores vem do ambiente; env ausente para o startup', () => {
  const pg = { connections: { citsmart: { type: 'postgres', host: '${PG_IP}', database: '${PG_DB}', userEnv: 'PG_USER', passwordEnv: 'PG_PWD' } } };
  const [c] = resolve(pg, { PG_IP: '10.0.0.1', PG_DB: 'cit', PG_USER: 'u', PG_PWD: 'p' });
  expect(c!.config).toMatchObject({ host: '10.0.0.1', database: 'cit' });
  expect(() => resolve(pg, {})).toThrow('env PG_IP não definida');
});

test('startup rejeita config inválida', () => {
  const r = raw() as any;
  r.connections.ch.url = 'não é url';
  r.connections.arma.senha = 'campo desconhecido';
  expect(() => resolve(r)).toThrow('connections inválido');
  expect(() => resolve({ connections: {} })).toThrow('ao menos uma');
});

test('connections.example.json + .env.example versionados são válidos e completos', async () => {
  const env = parseDotenv(await Bun.file('.env.example').text()) as Record<string, string>;
  const all = resolve(await Bun.file('connections.example.json').json(), env);
  expect(all.filter((c) => c.missing.length)).toEqual([]);
  expect(all.find((c) => c.name === 'citsmart')!.config).toMatchObject({ host: '10.0.0.10', port: 5432 });
});
