import { z } from 'zod';
import { defineTool } from './tool.ts';

export const listConnectionsTool = defineTool({
  name: 'list_connections',
  description: 'Lista as conexões configuradas, se são somente leitura e as envs que faltam',
  inputSchema: z.object({}),
  run: async (service) => service.list(),
});
