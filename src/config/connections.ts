import { dirname, join } from 'node:path';
import { z } from 'zod';
import type { Lookup } from './env.ts';

const Credentials = {
  user: z.string().optional(), // usuário literal, vence userEnv
  userEnv: z.string().optional(), // sobrescreve defaults.userEnv
  passwordEnv: z.string(),
  maxRows: z.coerce.number().int().positive().optional(), // sobrescreve defaults.maxRows
};

const Connection = z.discriminatedUnion('type', [
  z.object({ type: z.literal('oracle'), connectString: z.string(), poolMax: z.coerce.number().int().positive().optional(), ...Credentials }).strict(),
  z.object({ type: z.literal('clickhouse'), url: z.url(), ...Credentials }).strict(),
]);

export const ConnectionsFile = z.object({
  defaults: z.object({
    userEnv: z.string().optional(),
    maxRows: z.coerce.number().int().positive().default(1000), // protege o cliente MCP de respostas gigantes
    poolMax: z.coerce.number().int().positive().default(4),
  }).strict().prefault({}),
  connections: z.record(z.string().regex(/^[a-z0-9_]+$/, 'use só a-z, 0-9 e _'), Connection)
    .refine((c) => Object.keys(c).length > 0, 'declare ao menos uma conexão'),
}).strict();

export type ConnectionsFile = z.infer<typeof ConnectionsFile>;
export type ConnectionConfig = ConnectionsFile['connections'][string];

export interface ResolvedConnection {
  name: string;
  config: ConnectionConfig;
  user?: string;
  password?: string;
  missing: string[]; // nomes das envs ausentes, nunca valores
  maxRows: number;
  poolMax: number;
}

/** MCP_CONNECTIONS_FILE, senão ao lado do executável, senão na pasta atual (bun run). */
export async function findConnectionsFile(env: Lookup): Promise<string> {
  const explicit = env('MCP_CONNECTIONS_FILE');
  if (explicit) return explicit;
  const candidates = [join(dirname(process.execPath), 'connections.json'), join(process.cwd(), 'connections.json')];
  for (const path of candidates) if (await Bun.file(path).exists()) return path;
  throw new Error(`connections.json não encontrado (defina MCP_CONNECTIONS_FILE ou coloque em: ${candidates.join(', ')})`);
}

/** Lê o arquivo, aplica sobrescritas MCP_<CONEXAO>_<CAMPO> vindas do ambiente e valida tudo junto. */
export function parseConnectionsFile(raw: unknown, env: Lookup): ConnectionsFile {
  const conns = (raw as { connections?: Record<string, Record<string, unknown>> })?.connections ?? {};
  for (const [name, conn] of Object.entries(conns)) {
    for (const field of Object.keys(conn)) {
      if (field === 'type') continue;
      const v = env(`MCP_${name}_${field}`.toUpperCase());
      if (v !== undefined) conn[field] = v;
    }
  }
  const parsed = ConnectionsFile.safeParse(raw);
  if (!parsed.success) throw new Error(`connections inválido:\n${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

export function resolveConnections(file: ConnectionsFile, secret: Lookup): ResolvedConnection[] {
  return Object.entries(file.connections).map(([name, config]) => {
    const userEnv = config.userEnv ?? file.defaults.userEnv;
    const user = config.user ?? (userEnv ? secret(userEnv) : undefined);
    const password = secret(config.passwordEnv);
    const missing = [user ? null : (userEnv ?? 'user'), password ? null : config.passwordEnv].filter((m): m is string => !!m);
    const poolMax = (config.type === 'oracle' && config.poolMax) || file.defaults.poolMax;
    return { name, config, user, password, missing, maxRows: config.maxRows ?? file.defaults.maxRows, poolMax };
  });
}
