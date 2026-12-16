import type { Env } from './types.ts';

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
