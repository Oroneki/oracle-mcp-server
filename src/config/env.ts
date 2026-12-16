export type Env = Record<string, string | undefined>;

// Envs que o servidor conhece; as de banco são referenciadas no connections.json, as demais ficam para adapters futuros.
export const KNOWN_ENVS = [
  'ORACLE_ARMA_PWD', 'ORACLE_ARMAHOMO_PWD', 'ORACLE_ARMADEV_PWD', 'ORACLE_CENT_PWD', 'ORACLE_CENTHOMO_PWD',
  'ORACLE_ARMAHOMOANTIGO_PWD', 'ORACLE_VIVA_PWD', 'ORACLE_DATALAKE_PWD', 'ORACLE_USERNAME', 'ORACLE_LIB_DIR',
  'DEV_FOLDER', 'OPENAI_API_KEY', 'CITSMART_PASSWORD', 'REDMINE_PASSWORD', 'SEI_PASSWORD',
  'BCAD_API_KEY', 'BCAD_COUCHDB_USER', 'BCAD_COUCHDB_PASSWORD',
  'CITSMART_POSTGRES_DB_USER', 'CITSMART_POSTGRES_DB_PASSWORD', 'CITSMART_POSTGRES_DB_IP', 'CITSMART_POSTGRES_DB_DATABASE',
  'REDMINE_MYSQL_DB_USER', 'REDMINE_MYSQL_DB_PASSWORD', 'REDMINE_MYSQL_DB_HOST', 'CLICKHOUSE_PWD',
] as const;

/** Ambiente do processo; o que faltar vem das envs de usuário do Windows (cliente MCP aberto antes da env ser criada). */
export function loadEnv(): Env {
  return { ...readUserRegistryEnv(), ...process.env };
}

export function missingKnownEnvs(env: Env): string[] {
  return KNOWN_ENVS.filter((name) => !env[name]);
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
