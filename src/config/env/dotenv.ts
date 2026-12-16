import type { Env } from './types.ts';

/**
 * KEY=valor por linha. `${VAR}` é expandido com as chaves anteriores do arquivo ou com `base`
 * (o ambiente); aspas simples deixam o valor literal. VAR desconhecida fica como está, para o erro aparecer.
 */
export function parseDotenv(text: string, base: Env = {}): Env {
  const env: Env = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([\w.]+)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    const [, key, value] = m as unknown as [string, string, string];
    const quoted = value.match(/^(['"])(.*)\1$/);
    const raw = quoted ? quoted[2]! : value.replace(/\s+#.*$/, '');
    env[key] = quoted?.[1] === "'" ? raw : raw.replace(/\$\{(\w+)\}/g, (ref, k: string) => env[k] ?? base[k] ?? ref);
  }
  return env;
}
