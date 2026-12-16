import { expect, test } from 'bun:test';
import { parseRegQuery } from '../src/config/env.ts';

test('parseRegQuery lê REG_SZ e expande REG_EXPAND_SZ', () => {
  const out = '\r\nHKEY_CURRENT_USER\\Environment\r\n    ORACLE_ARMA_PWD    REG_SZ    s3 cr3t\r\n    DEV_FOLDER    REG_EXPAND_SZ    %USERPROFILE%\\dev\r\n    VAZIA    REG_SZ    \r\n';
  expect(parseRegQuery(out, { USERPROFILE: 'C:\\Users\\x' })).toEqual({
    ORACLE_ARMA_PWD: 's3 cr3t',
    DEV_FOLDER: 'C:\\Users\\x\\dev',
    VAZIA: '',
  });
});
