import { expect, test } from 'bun:test';
import { parseDotenv } from '../src/config/env/dotenv.ts';
import { parseRegQuery } from '../src/config/env/windows-registry.ts';

test('parseRegQuery lê REG_SZ e expande REG_EXPAND_SZ', () => {
  const out = '\r\nHKEY_CURRENT_USER\\Environment\r\n    ORACLE_ARMA_PWD    REG_SZ    s3 cr3t\r\n    DEV_FOLDER    REG_EXPAND_SZ    %USERPROFILE%\\dev\r\n    VAZIA    REG_SZ    \r\n';
  expect(parseRegQuery(out, { USERPROFILE: 'C:\\Users\\x' })).toEqual({
    ORACLE_ARMA_PWD: 's3 cr3t',
    DEV_FOLDER: 'C:\\Users\\x\\dev',
    VAZIA: '',
  });
});

test('parseDotenv: comentários, export, aspas e # dentro de aspas', () => {
  const text = '# comentário\nA=1\nexport B = dois # nota\nC="com # dentro"\nD=\'x y\'\n\nlixo sem igual\n';
  expect(parseDotenv(text)).toEqual({ A: '1', B: 'dois', C: 'com # dentro', D: 'x y' });
});

test('parseDotenv expande ${VAR} do próprio arquivo e do ambiente; aspas simples ficam literais', () => {
  const text = 'BASE=C:/sefaz\nLOG=${BASE}/logs\nHOME_LOG="${USERPROFILE}/x"\nLIT=\'${BASE}\'\nNADA=${NAO_EXISTE}\n';
  expect(parseDotenv(text, { USERPROFILE: 'C:/Users/p' })).toEqual({
    BASE: 'C:/sefaz', LOG: 'C:/sefaz/logs', HOME_LOG: 'C:/Users/p/x', LIT: '${BASE}', NADA: '${NAO_EXISTE}',
  });
});
