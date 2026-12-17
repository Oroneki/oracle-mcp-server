import { z } from 'zod';

// coerce/stringbool: sobrescritas por env chegam como texto
const count = () => z.coerce.number().int().nonnegative();
const bool = () => z.union([z.boolean(), z.stringbool()]);

const common = {
  user: z.string().optional(), // usuário literal, vence userEnv
  userEnv: z.string().optional(), // sobrescreve defaults.userEnv
  passwordEnv: z.string(),
  // estes sobrescrevem os defaults
  maxRows: count().optional(),
  queryTimeoutMs: count().optional(),
  readOnly: bool().optional(),
  poolMin: count().optional(),
  poolMax: count().optional(),
  confirmRows: count().optional(),
};
const sqlServer = { host: z.string(), port: count().optional(), database: z.string(), ...common };

export const OracleSchema = z.object({ type: z.literal('oracle'), connectString: z.string(), ...common }).strict();
export const ClickHouseSchema = z.object({ type: z.literal('clickhouse'), url: z.url(), ...common }).strict();
export const PostgresSchema = z.object({ type: z.literal('postgres'), ...sqlServer }).strict();
export const MySqlSchema = z.object({ type: z.literal('mysql'), ...sqlServer }).strict();

export const schemaByType = { oracle: OracleSchema, clickhouse: ClickHouseSchema, postgres: PostgresSchema, mysql: MySqlSchema };

export const DefaultsSchema = z.object({
  userEnv: z.string().optional(),
  maxRows: count().default(1000), // protege o cliente MCP de respostas gigantes
  queryTimeoutMs: count().default(30_000),
  readOnly: bool().default(true), // seguro sem config: esquecer o .env nunca libera escrita
  poolMin: count().default(0), // 0: só abre conexão quando alguém usa
  poolMax: count().default(4),
  confirmRows: count().default(100_000), // EXPLAIN prévio pede confirmação a partir disso; 0 desliga
}).strict();

export const ConnectionsFileSchema = z.object({
  '$schema': z.string().optional(),
  defaults: DefaultsSchema.prefault({}),
  connections: z.record(
    z.string().regex(/^[a-z0-9_]+$/, 'use só a-z, 0-9 e _'),
    z.discriminatedUnion('type', [OracleSchema, ClickHouseSchema, PostgresSchema, MySqlSchema]),
  ).refine((c) => Object.keys(c).length > 0, 'declare ao menos uma conexão'),
}).strict();

export type ConnectionsFile = z.infer<typeof ConnectionsFileSchema>;
export type ConnectionConfig = ConnectionsFile['connections'][string];
