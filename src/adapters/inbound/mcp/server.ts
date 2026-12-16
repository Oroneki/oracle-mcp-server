import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';
import type { DatabaseService } from '../../../core/services/database.service.ts';
import { log } from '../../../log.ts';

const text = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] });

export interface ServerOptions { name: string; version: string; logSql: boolean }

export async function startMcpServer(service: DatabaseService, opts: ServerOptions) {
  const server = new McpServer({ name: opts.name, version: opts.version });

  /** Auditoria: uma linha por chamada, com conexão, duração, linhas e erro. */
  const audited = <A extends Record<string, unknown>>(tool: string, fn: (args: A) => Promise<unknown>) => async (args: A) => {
    const started = performance.now();
    const fields = { tool, connection: args.connection, ...(opts.logSql && args.sql ? { sql: String(args.sql).slice(0, 4000) } : {}) };
    try {
      const result = await fn(args);
      const rows = (result as { rows?: unknown[] })?.rows?.length;
      log.info('tool ok', { ...fields, ms: Math.round(performance.now() - started), rows });
      return text(result);
    } catch (e) {
      log.warn('tool falhou', { ...fields, ms: Math.round(performance.now() - started), error: e });
      throw e;
    }
  };

  server.registerTool('list_connections', { description: 'Lista as conexões configuradas, se são somente leitura e as envs que faltam' },
    audited('list_connections', async () => service.list()));

  server.registerTool('query', {
    description: 'Executa SQL em uma conexão. Conexões somente leitura aceitam uma instrução SELECT/WITH/SHOW/DESCRIBE/EXPLAIN por chamada.',
    inputSchema: z.object({ connection: z.string(), sql: z.string() }),
  }, audited('query', ({ connection, sql }) => service.query(connection, sql)));

  server.registerTool('list_tables', {
    description: 'Lista tabelas e views de um schema (padrão: o do usuário/banco atual)',
    inputSchema: z.object({ connection: z.string(), schema: z.string().optional() }),
  }, audited('list_tables', ({ connection, schema }) => service.listTables(connection, schema)));

  server.registerTool('describe_table', {
    description: 'Mostra as colunas de uma tabela; aceita "schema.tabela"',
    inputSchema: z.object({ connection: z.string(), table: z.string() }),
  }, audited('describe_table', ({ connection, table }) => service.describeTable(connection, table)));

  await server.connect(new StdioServerTransport());
}
