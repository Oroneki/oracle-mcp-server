import type { DatabasePort } from '../ports/database.port.ts';

export interface ConnectionInfo {
  name: string;
  type: string;
  readOnly: boolean;
  missing: string[]; // envs de credencial ausentes
  warnRows: number; // 0 desliga o EXPLAIN prévio
}

export interface Connection {
  info: ConnectionInfo;
  create: () => DatabasePort; // lazy: só conecta no primeiro uso
}
