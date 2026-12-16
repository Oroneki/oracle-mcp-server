import { dirname, join } from 'node:path';

export type Env = Record<string, string | undefined>;
/** Busca um valor por chave. Hoje: env/registro/.env. Amanhã: um secret manager com a mesma assinatura. */
export type Lookup = (key: string) => string | undefined;

/**
 * Prioridade: ambiente do processo > envs de usuário do Windows (cliente MCP aberto antes da env existir)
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
  return { ...parseDotenv(await file.text()), ...base };
}

export function parseDotenv(text: string): Env {
  const env: Env = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([\w.]+)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    const [, key, value] = m as unknown as [string, string, string];
    const quoted = value.match(/^(['"])(.*)\1$/);
    env[key] = quoted ? quoted[2] : value.replace(/\s+#.*$/, '');
  }
  return env;
}

function readUserRegistryEnv(): Env {
  if (process.platform !== 'win32') return {};
  // chcp 65001: faz o reg.exe escrever em UTF-8, senão valores com acento chegam trocados
  const r = Bun.spawnSync(['cmd', '/d', '/c', 'chcp 65001 >nul & reg query HKCU\\Environment'], { stderr: 'ignore' });
  if (!r.success) return {};
  return parseRegQuery(r.stdout.toString(), process.env);
}

/** Interpreta a saída de `reg query`; REG_EXPAND_SZ tem %VAR% expandido com base em `base`. */
export function parseRegQuery(output: string, base: Env): Env {
  const env: Env = {};
  for (const line of output.split(/\r?\n/)) {
    const m = line.match(/^ {4}(.+?) {4}(REG_SZ|REG_EXPAND_SZ) {4}(.*)$/);
    if (!m) continue;
    const [, name, type, value] = m as unknown as [string, string, string, string];
    env[name] = type === 'REG_EXPAND_SZ' ? value.replace(/%([^%]+)%/g, (raw, v: string) => base[v] ?? raw) : value;
  }
  return env;
}
