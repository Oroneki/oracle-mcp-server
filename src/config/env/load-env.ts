import { dirname, join } from 'node:path';
import { parseDotenv } from './dotenv.ts';
import type { Env } from './types.ts';
import { readUserRegistryEnv } from './windows-registry.ts';

/**
 * Prioridade: ambiente do processo > envs de usuário do Windows
 * > arquivo .env (MCP_ENV_FILE, senão ao lado do executável; em `bun run` o Bun já carrega o .env da pasta).
 */
export async function loadEnv(): Promise<Env> {
  const base: Env = { ...readUserRegistryEnv(), ...process.env };
  const path = base.MCP_ENV_FILE ?? join(dirname(process.execPath), '.env');
  const file = Bun.file(path);
  if (!(await file.exists())) {
    if (base.MCP_ENV_FILE) throw new Error(`MCP_ENV_FILE não encontrado: ${path}`);
    return base;
  }
  return { ...parseDotenv(await file.text(), base), ...base };
}
