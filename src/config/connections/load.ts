import { dirname, join } from 'node:path';
import { z } from 'zod';
import type { Lookup } from '../env/types.ts';
import { ConnectionsFileSchema, DefaultsSchema, schemaByType, type ConnectionsFile } from './schema.ts';

/** MCP_CONNECTIONS_FILE, senão ao lado do executável, senão na pasta atual (bun run). */
export async function findConnectionsFile(env: Lookup): Promise<string> {
  const explicit = env('MCP_CONNECTIONS_FILE');
  if (explicit) return explicit;
  const candidates = [join(dirname(process.execPath), 'connections.json'), join(process.cwd(), 'connections.json')];
  for (const path of candidates) if (await Bun.file(path).exists()) return path;
  throw new Error(`connections.json não encontrado (defina MCP_CONNECTIONS_FILE ou coloque em: ${candidates.join(', ')})`);
}

type RawFile = { defaults?: Record<string, unknown>; connections?: Record<string, Record<string, unknown>> };

/** Aplica as envs (sobrescritas e ${VAR}) e valida o arquivo inteiro de uma vez. */
export function parseConnectionsFile(raw: unknown, env: Lookup): ConnectionsFile {
  const file = (raw ?? {}) as RawFile;
  const fieldsOf = (type: unknown) => Object.keys(schemaByType[type as keyof typeof schemaByType]?.shape ?? {});
  const parsed = ConnectionsFileSchema.safeParse({
    ...file,
    defaults: withEnv(file.defaults, 'MCP_DEFAULT', Object.keys(DefaultsSchema.shape), env),
    connections: Object.fromEntries(Object.entries(file.connections ?? {}).map(([name, c]) => [name, withEnv(c, `MCP_${name}`, fieldsOf(c?.type), env)])),
  });
  if (!parsed.success) throw new Error(`connections inválido:\n${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

/** Qualquer campo do schema pode vir de <PREFIXO>_<CAMPO> e qualquer texto pode citar uma env com ${VAR}. */
function withEnv(obj: Record<string, unknown> = {}, prefix: string, fields: string[], env: Lookup) {
  const out: Record<string, unknown> = {};
  for (const field of new Set([...Object.keys(obj), ...fields])) {
    const value = (field === 'type' ? undefined : env(`${prefix}_${field}`.toUpperCase())) ?? obj[field];
    if (value !== undefined) out[field] = typeof value === 'string' ? interpolate(value, env, `${prefix.toLowerCase()}.${field}`) : value;
  }
  return out;
}

function interpolate(text: string, env: Lookup, where: string): string {
  return text.replace(/\$\{(\w+)\}/g, (_, key: string) => {
    const value = env(key);
    if (value === undefined) throw new Error(`${where}: env ${key} não definida`);
    return value;
  });
}
