import { expect, test } from 'bun:test';
import { parseConnectionsFile, resolveConnections } from '../src/config/connections.ts';

const lookupOf = (env: Record<string, string>) => (k: string) => env[k];
const raw = () => ({
  defaults: { userEnv: 'ORACLE_USERNAME' },
  connections: {
    arma: { type: 'oracle', connectString: 'h:1521/A', passwordEnv: 'ORACLE_ARMA_PWD' },
    dl: { type: 'oracle', connectString: 'h:1521/D', userEnv: 'DL_USER', passwordEnv: 'DL_PWD' },
    ch: { type: 'clickhouse', url: 'http://h:8123', user: 'leitor', passwordEnv: 'CH_PWD' },
  },
});

test('usuário padrão, sobrescrita por conexão e envs ausentes', () => {
  const env = lookupOf({ ORACLE_USERNAME: 'padrao', ORACLE_ARMA_PWD: 'x', DL_USER: 'outro', CH_PWD: 'y' });
  const [arma, dl, ch] = resolveConnections(parseConnectionsFile(raw(), env), env);
  expect([arma!.user, arma!.missing]).toEqual(['padrao', []]);
  expect([dl!.user, dl!.missing]).toEqual(['outro', ['DL_PWD']]);
  expect([ch!.user, ch!.missing]).toEqual(['leitor', []]);
});

test('MCP_<CONEXAO>_<CAMPO> sobrescreve o arquivo', () => {
  const file = parseConnectionsFile(raw(), lookupOf({ MCP_ARMA_CONNECTSTRING: 'outro:1521/A' }));
  expect(file.connections.arma).toMatchObject({ connectString: 'outro:1521/A' });
});

test('startup rejeita config inválida', () => {
  const r = raw() as any;
  r.connections.ch.url = 'não é url';
  r.connections.arma.senha = 'campo desconhecido';
  expect(() => parseConnectionsFile(r, lookupOf({}))).toThrow('connections inválido');
  expect(() => parseConnectionsFile({ connections: {} }, lookupOf({}))).toThrow('ao menos uma');
});

test('connections.example.json versionado é válido', async () => {
  parseConnectionsFile(await Bun.file('connections.example.json').json(), lookupOf({}));
});
