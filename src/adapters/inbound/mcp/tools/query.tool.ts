import { z } from 'zod';
import { defineTool } from './tool.ts';

export const queryTool = defineTool({
  name: 'query',
  description: 'Executa SQL em uma conexão. Conexões somente leitura aceitam uma instrução SELECT/WITH/SHOW/DESCRIBE/EXPLAIN por chamada. Consultas com custo estimado alto pedem confirmação ao usuário antes de executar.',
  inputSchema: z.object({ connection: z.string(), sql: z.string() }),
  run: (service, { connection, sql }, confirmed) => service.query(connection, sql, confirmed),
});
