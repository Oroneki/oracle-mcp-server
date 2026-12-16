import { z } from 'zod';
import { defineTool } from './tool.ts';

export const listTablesTool = defineTool({
  name: 'list_tables',
  description: 'Lista tabelas e views de um schema (padrão: o do usuário/banco atual)',
  inputSchema: z.object({ connection: z.string(), schema: z.string().optional() }),
  run: (service, { connection, schema }) => service.listTables(connection, schema),
});
