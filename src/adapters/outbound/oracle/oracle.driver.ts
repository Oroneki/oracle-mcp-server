import { mkdirSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import oracledb from 'oracledb';

const embedded = Bun.embeddedFiles as File[]; // vazio em `bun run`
const nodeBinary = embedded.filter((f) => /^oracledb-.*\.node$/.test(f.name));
const instantClient = embedded.filter((f) => /\.dll$|_LICENSE$/i.test(f.name));

/**
 * Thick ou Thin, uma vez, antes da 1ª conexão: depois dela o modo não muda.
 * Thick aceita verificadores de senha antigos (10G, NJS-116 no Thin) e bancos anteriores ao 12.1.
 * Instant Client: ORACLE_LIB_DIR, senão o embutido no .exe (build com BUILD_INSTANT_CLIENT_DIR), senão Thin.
 */
export async function initOracleDriver(libDir?: string) {
  const source = libDir ? 'ORACLE_LIB_DIR' : instantClient.length ? 'embutido' : undefined;
  libDir ??= instantClient.length ? await extract(instantClient, `instantclient-${fingerprint(instantClient)}`) : undefined;
  if (libDir) oracledb.initOracleClient({ libDir, binaryDir: nodeBinary.length ? await extract(nodeBinary, 'node') : undefined });
  return oracledb.thin ? { mode: 'thin' as const } : { mode: 'thick' as const, client: oracledb.oracleClientVersionString, source, libDir };
}

const fingerprint = (files: File[]) => Bun.hash(files.map((f) => `${f.name}:${f.size}`).join()).toString(36);

/** O oracledb e o Instant Client só carregam do disco: extrai para %TEMP%\sefaz-db-mcp\<sub>, uma vez por versão. */
async function extract(files: File[], sub: string) {
  const dir = join(tmpdir(), 'sefaz-db-mcp', sub);
  mkdirSync(dir, { recursive: true });
  for (const f of files) {
    const path = join(dir, f.name);
    const disk = Bun.file(path);
    if ((await disk.exists()) && disk.size === f.size) continue; // já extraído (e talvez carregado por outro processo)
    // grava ao lado e renomeia: outro processo nunca carrega uma DLL pela metade
    const tmp = `${path}.${process.pid}.tmp`;
    await Bun.write(tmp, f);
    try {
      renameSync(tmp, path);
    } catch (e) {
      rmSync(tmp, { force: true });
      if (Bun.file(path).size !== f.size) throw e; // outro processo extraiu ao mesmo tempo: o arquivo dele serve
    }
  }
  return dir;
}
