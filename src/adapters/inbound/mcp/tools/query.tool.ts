import { z } from 'zod';
import { defineTool } from './tool.ts';

export const queryTool = defineTool({
  name: 'query',
  description: 'Executa SQL em uma conexão. Conexões somente leitura aceitam uma instrução SELECT/WITH/SHOW/DESCRIBE/EXPLAIN por chamada. Se vier `warnings` (consulta custosa: leitura completa ou muitas linhas), repasse o aviso ao usuário.',
  inputSchema: z.object({ connection: z.string(), sql: z.string() }),
  run: (service, { connection, sql }) => service.query(connection, sql),
});
