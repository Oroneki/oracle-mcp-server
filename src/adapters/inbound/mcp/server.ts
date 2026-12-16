import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';
import type { DatabaseService } from '../../../core/services/database.service.ts';

const text = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] });

export async function startMcpServer(service: DatabaseService) {
  const server = new McpServer({ name: 'sefaz-db-mcp', version: '0.1.0' });

  server.registerTool('list_connections', { description: 'Lista as conexões configuradas e as envs que faltam em cada uma' },
    async () => text(service.list()));

  server.registerTool('query', {
    description: 'Executa SQL em uma conexão',
    inputSchema: z.object({ connection: z.string(), sql: z.string() }),
  }, async ({ connection, sql }) => text(await service.query(connection, sql)));

  await server.connect(new StdioServerTransport());
}
