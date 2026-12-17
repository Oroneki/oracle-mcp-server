import type { z } from 'zod';
import type { DatabaseService } from '../../../../core/services/database.service.ts';

export interface Tool<S extends z.ZodObject = z.ZodObject> {
  name: string;
  description: string;
  inputSchema: S;
  run: (service: DatabaseService, args: z.infer<S>, confirmed: boolean) => Promise<unknown>; // confirmed: o usuário aceitou o custo
}

export const defineTool = <S extends z.ZodObject>(tool: Tool<S>) => tool;
