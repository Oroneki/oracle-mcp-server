import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 } as const;
export type Level = keyof typeof LEVELS;

const state = { app: 'mcp', level: 'info' as Level, file: undefined as string | undefined, secrets: [] as string[] };

export function configureLogger(opts: { app: string; level?: string; file?: string }) {
  if (opts.level && !(opts.level in LEVELS)) throw new Error(`MCP_LOG_LEVEL inválido: ${opts.level} (use ${Object.keys(LEVELS).join(', ')})`);
  state.app = opts.app;
  state.level = (opts.level as Level) ?? state.level;
  if (opts.file) mkdirSync(dirname(opts.file), { recursive: true });
  state.file = opts.file;
}

/** Rede de segurança: qualquer um destes valores é trocado por *** antes de escrever. */
export function addSecrets(...values: (string | undefined)[]) {
  for (const v of values) if (v && v.length > 2) state.secrets.push(v, JSON.stringify(v).slice(1, -1));
}

function write(level: Level, msg: string, fields?: Record<string, unknown>) {
  if (LEVELS[level] < LEVELS[state.level]) return;
  const json = JSON.stringify({ ts: new Date().toISOString(), level, app: state.app, msg, ...fields }, (_, v) => (v instanceof Error ? v.message : v));
  const line = state.secrets.reduce((l, s) => l.split(s).join('***'), json) + '\n';
  process.stderr.write(line); // stdout é do protocolo MCP
  if (!state.file) return;
  try {
    appendFileSync(state.file, line); // síncrono: a linha está no disco antes de seguir, mesmo se o processo cair
  } catch (e) {
    process.stderr.write(`{"level":"error","msg":"log em arquivo desativado","error":${JSON.stringify((e as Error).message)}}\n`);
    state.file = undefined;
  }
}

// shortcut: sem rotação de arquivo; usar logrotate/tarefa agendada ou trocar por rotação diária se o arquivo crescer demais.
export const log = {
  debug: (msg: string, fields?: Record<string, unknown>) => write('debug', msg, fields),
  info: (msg: string, fields?: Record<string, unknown>) => write('info', msg, fields),
  warn: (msg: string, fields?: Record<string, unknown>) => write('warn', msg, fields),
  error: (msg: string, fields?: Record<string, unknown>) => write('error', msg, fields),
};
