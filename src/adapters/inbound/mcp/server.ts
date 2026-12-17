import { acceptedContent, inputRequired, McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';
import { needsConfirmation } from '../../../core/domain/query.ts';
import type { DatabaseService } from '../../../core/services/database.service.ts';
import { log } from '../../../shared/logger.ts';
import { audited } from './audit.ts';
import { tools } from './tools/index.ts';

export interface ServerOptions { name: string; version: string; logSql: boolean }

const asText = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] });
const ConfirmSchema = z.object({ confirm: z.boolean().describe('Executar mesmo assim') });

export async function startMcpServer(service: DatabaseService, opts: ServerOptions) {
  const server = new McpServer({ name: opts.name, version: opts.version });
  // cliente antigo declara as capacidades no initialize; sem elicitation, não há como perguntar ao usuário
  const cannotAsk = () => { const caps = server.server.getClientCapabilities(); return !!caps && !caps.elicitation; };

  for (const tool of tools) {
    server.registerTool(tool.name, { description: tool.description, inputSchema: tool.inputSchema }, async (args: Record<string, unknown>, ctx) => {
      const answered = ctx.mcpReq.inputResponses?.confirm !== undefined;
      const confirmed = acceptedContent(ctx.mcpReq.inputResponses, 'confirm', ConfirmSchema)?.confirm === true;
      if (answered && !confirmed) return asText({ executada: false, motivo: 'O usuário não confirmou a consulta custosa.' });
      if (confirmed) log.warn('custo aceito pelo usuário', { tool: tool.name, connection: args.connection });

      const result = await audited(tool.name, opts.logSql, (a) => tool.run(service, a, confirmed))(args);
      if (!needsConfirmation(result)) return asText(result);
      if (cannotAsk()) return asText({ executada: false, motivo: 'Consulta custosa e o cliente MCP não permite pedir confirmação ao usuário. Restrinja a consulta.', avisos: result.confirm });
      return inputRequired({
        inputRequests: { confirm: inputRequired.elicit({ message: `${result.confirm.join('\n')}\n\nExecutar mesmo assim?`, requestedSchema: ConfirmSchema }) },
      });
    });
  }
  await server.connect(new StdioServerTransport());
}
