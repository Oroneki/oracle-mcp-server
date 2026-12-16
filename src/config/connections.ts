import { dirname, join } from 'node:path';
import { z } from 'zod';
import type { QueryOptions } from '../core/domain/types.ts';
import type { Lookup } from './env.ts';

// coerce/stringbool: sobrescritas por env chegam como texto
const count = () => z.coerce.number().int().nonnegative();
const bool = () => z.union([z.boolean(), z.stringbool()]);

const Common = {
  user: z.string().optional(), // usuário literal, vence userEnv
  userEnv: z.string().optional(), // sobrescreve defaults.userEnv
  passwordEnv: z.string(),
  maxRows: count().optional(), // estes três sobrescrevem os defaults
  queryTimeoutMs: count().optional(),
  readOnly: bool().optional(),
  poolMin: count().optional(),
  poolMax: count().optional(),
};
const SqlServer = { host: z.string(), port: count().optional(), database: z.string(), ...Common };

const Oracle = z.object({ type: z.literal('oracle'), connectString: z.string(), ...Common }).strict();
const ClickHouse = z.object({ type: z.literal('clickhouse'), url: z.url(), ...Common }).strict();
const Postgres = z.object({ type: z.literal('postgres'), ...SqlServer }).strict();
const MySql = z.object({ type: z.literal('mysql'), ...SqlServer }).strict();
const byType = { oracle: Oracle, clickhouse: ClickHouse, postgres: Postgres, mysql: MySql };

const Defaults = z.object({
  userEnv: z.string().optional(),
  maxRows: count().default(1000), // protege o cliente MCP de respostas gigantes
  queryTimeoutMs: count().default(30_000),
  readOnly: bool().default(true),
  poolMin: count().default(0), // 0: só abre conexão quando alguém usa
  poolMax: count().default(4),
}).strict();

export const ConnectionsFile = z.object({
  defaults: Defaults.prefault({}),
  connections: z.record(z.string().regex(/^[a-z0-9_]+$/, 'use só a-z, 0-9 e _'), z.discriminatedUnion('type', [Oracle, ClickHouse, Postgres, MySql]))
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
  options: QueryOptions;
  pool: { min: number; max: number };
}

/** MCP_CONNECTIONS_FILE, senão ao lado do executável, senão na pasta atual (bun run). */
export async function findConnectionsFile(env: Lookup): Promise<string> {
  const explicit = env('MCP_CONNECTIONS_FILE');
  if (explicit) return explicit;
  const candidates = [join(dirname(process.execPath), 'connections.json'), join(process.cwd(), 'connections.json')];
  for (const path of candidates) if (await Bun.file(path).exists()) return path;
  throw new Error(`connections.json não encontrado (defina MCP_CONNECTIONS_FILE ou coloque em: ${candidates.join(', ')})`);
}

/**
 * Qualquer campo do schema pode vir do ambiente (MCP_DEFAULT_<CAMPO>, MCP_<CONEXAO>_<CAMPO>)
 * e qualquer texto pode citar uma env com ${VAR}.
 */
function withEnv(obj: Record<string, unknown> = {}, prefix: string, fields: string[], env: Lookup) {
  const out: Record<string, unknown> = {};
  for (const f of new Set([...Object.keys(obj), ...fields])) {
    const v = (f === 'type' ? undefined : env(`${prefix}_${f}`.toUpperCase())) ?? obj[f];
    if (v === undefined) continue;
    out[f] = typeof v !== 'string' ? v : v.replace(/\$\{(\w+)\}/g, (_, k: string) => {
      const value = env(k);
      if (value === undefined) throw new Error(`${prefix.toLowerCase()}.${f}: env ${k} não definida`);
      return value;
    });
  }
  return out;
}

export function parseConnectionsFile(raw: unknown, env: Lookup): ConnectionsFile {
  const file = (raw ?? {}) as { defaults?: Record<string, unknown>; connections?: Record<string, Record<string, unknown>> };
  const shape = (type: unknown) => Object.keys(byType[type as keyof typeof byType]?.shape ?? {});
  const parsed = ConnectionsFile.safeParse({
    ...file,
    defaults: withEnv(file.defaults, 'MCP_DEFAULT', Object.keys(Defaults.shape), env),
    connections: Object.fromEntries(Object.entries(file.connections ?? {}).map(([name, c]) => [name, withEnv(c, `MCP_${name}`, shape(c?.type), env)])),
  });
  if (!parsed.success) throw new Error(`connections inválido:\n${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

export function resolveConnections({ defaults: d, connections }: ConnectionsFile, secret: Lookup): ResolvedConnection[] {
  return Object.entries(connections).map(([name, config]) => {
    const userEnv = config.userEnv ?? d.userEnv;
    const user = config.user ?? (userEnv ? secret(userEnv) : undefined);
    const password = secret(config.passwordEnv);
    const missing = [user ? null : (userEnv ?? 'user'), password ? null : config.passwordEnv].filter((m): m is string => !!m);
    return {
      name, config, user, password, missing,
      options: { maxRows: config.maxRows ?? d.maxRows, timeoutMs: config.queryTimeoutMs ?? d.queryTimeoutMs, readOnly: config.readOnly ?? d.readOnly },
      pool: { min: config.poolMin ?? d.poolMin, max: config.poolMax ?? d.poolMax },
    };
  });
}
