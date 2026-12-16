import { describeTableTool } from './describe-table.tool.ts';
import { listConnectionsTool } from './list-connections.tool.ts';
import { listTablesTool } from './list-tables.tool.ts';
import { queryTool } from './query.tool.ts';
import type { Tool } from './tool.ts';

// Tool nova: crie o arquivo *.tool.ts e adicione aqui.
export const tools: Tool<any>[] = [listConnectionsTool, queryTool, listTablesTool, describeTableTool];
