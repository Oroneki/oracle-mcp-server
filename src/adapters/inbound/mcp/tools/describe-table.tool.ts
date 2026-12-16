import { z } from 'zod';
import { defineTool } from './tool.ts';

export const describeTableTool = defineTool({
  name: 'describe_table',
  description: 'Mostra as colunas de uma tabela; aceita "schema.tabela"',
  inputSchema: z.object({ connection: z.string(), table: z.string() }),
  run: (service, { connection, table }) => service.describeTable(connection, table),
});
