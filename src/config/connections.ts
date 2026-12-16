import { dirname, join } from 'node:path';
import { z } from 'zod';

const OracleConnection = z.object({
  type: z.literal('oracle'),
  connectString: z.string(),
  userEnv: z.string(),
  passwordEnv: z.string(),
});

const ClickHouseConnection = z.object({
  type: z.literal('clickhouse'),
  url: z.string(),
  username: z.string(),
  passwordEnv: z.string(),
});

export const ConnectionsFile = z.record(z.string(), z.discriminatedUnion('type', [OracleConnection, ClickHouseConnection]));
export type ConnectionConfig = z.infer<typeof ConnectionsFile>[string];

/** connections.json ao lado do executável; em `bun run`, o da pasta atual. Só host/usuário/nome da env, nunca senha. */
export async function loadConnections(): Promise<Record<string, ConnectionConfig>> {
  const candidates = [join(dirname(process.execPath), 'connections.json'), join(process.cwd(), 'connections.json')];
  for (const path of candidates) {
    const file = Bun.file(path);
    if (await file.exists()) return ConnectionsFile.parse(await file.json());
  }
  throw new Error(`connections.json não encontrado em: ${candidates.join(', ')}`);
}
