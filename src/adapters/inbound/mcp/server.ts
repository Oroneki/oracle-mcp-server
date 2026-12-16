import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import type { DatabaseService } from '../../../core/services/database.service.ts';
import { audited } from './audit.ts';
import { tools } from './tools/index.ts';

export interface ServerOptions { name: string; version: string; logSql: boolean }

const asText = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] });

export async function startMcpServer(service: DatabaseService, opts: ServerOptions) {
  const server = new McpServer({ name: opts.name, version: opts.version });
  for (const tool of tools) {
    const run = audited(tool.name, opts.logSql, (args) => tool.run(service, args));
    server.registerTool(tool.name, { description: tool.description, inputSchema: tool.inputSchema }, async (args: Record<string, unknown>) => asText(await run(args)));
  }
  await server.connect(new StdioServerTransport());
}
