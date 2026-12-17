import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import oracledb from 'oracledb';

/**
 * Thick (Instant Client em `libDir`) ou Thin. Chamar uma vez, antes da 1ª conexão: depois dela o modo não muda.
 * Thick aceita verificadores de senha antigos (10G, NJS-116 no Thin) e bancos anteriores ao 12.1.
 */
export async function initOracleDriver(libDir?: string) {
  if (libDir) oracledb.initOracleClient({ libDir, binaryDir: await extractEmbeddedBinary() });
  return oracledb.thin ? { mode: 'thin' as const } : { mode: 'thick' as const, client: oracledb.oracleClientVersionString };
}

/** No .exe o oracledb-*.node vem embutido (ver script build); o oracledb só carrega do disco, então vai para uma pasta de cache. */
async function extractEmbeddedBinary(): Promise<string | undefined> {
  const blob = Bun.embeddedFiles.find((f) => /^oracledb-.*\.node$/.test((f as File).name)) as File | undefined;
  if (!blob) return undefined; // bun run: o oracledb acha o binário em node_modules
  const dir = join(tmpdir(), 'sefaz-db-mcp');
  const path = join(dir, blob.name); // o nome traz a versão do oracledb: versões diferentes não se sobrescrevem
  const disk = Bun.file(path);
  // mesmo tamanho = já extraído; outro processo pode estar com a DLL carregada e o Windows não deixa sobrescrever
  if (!(await disk.exists()) || disk.size !== blob.size) {
    mkdirSync(dir, { recursive: true });
    await Bun.write(path, blob);
  }
  return dir;
}
