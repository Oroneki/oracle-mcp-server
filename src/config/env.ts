export type Env = Record<string, string | undefined>;
/** Busca um valor por chave. Hoje: env/registro. Amanhã: um secret manager com a mesma assinatura. */
export type Lookup = (key: string) => string | undefined;

/** Ambiente do processo; o que faltar vem das envs de usuário do Windows (cliente MCP aberto antes da env ser criada). */
export function loadEnv(): Env {
  return { ...readUserRegistryEnv(), ...process.env };
}

function readUserRegistryEnv(): Env {
  if (process.platform !== 'win32') return {};
  const r = Bun.spawnSync(['reg', 'query', 'HKCU\\Environment'], { stderr: 'ignore' });
  if (!r.success) return {};
  // shortcut: stdout decodificado como UTF-8, valores com acento no codepage do console podem vir trocados; trocar por leitura via PowerShell se aparecer.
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
