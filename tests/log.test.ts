import { expect, test } from 'bun:test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addSecrets, configureLogger, log } from '../src/shared/logger.ts';

test('log em arquivo: JSON por linha, nível mínimo e segredos mascarados', async () => {
  const file = join(tmpdir(), `mcp-log-${crypto.randomUUID()}`, 'app.log');
  configureLogger({ app: 'teste', level: 'info', file });
  addSecrets('s3cr3t', 'db.interno:1521/VENDAS');
  log.debug('não aparece');
  log.info('conectando', { target: 'db.interno:1521/VENDAS', error: new Error('senha s3cr3t errada') });
  const lines = (await Bun.file(file).text()).trim().split('\n').map((l) => JSON.parse(l));
  expect(lines).toHaveLength(1);
  expect(lines[0]).toMatchObject({ level: 'info', app: 'teste', msg: 'conectando', target: '***', error: 'senha *** errada' });
  expect(() => configureLogger({ app: 'x', level: 'verbose' })).toThrow('MCP_LOG_LEVEL');
});
