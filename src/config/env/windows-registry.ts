import type { Env } from './types.ts';

/** Envs de usuário do Windows: vistas mesmo se o cliente MCP foi aberto antes de a env existir. */
export function readUserRegistryEnv(): Env {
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
