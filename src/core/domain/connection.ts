import type { DatabasePort } from '../ports/database.port.ts';

export interface ConnectionInfo {
  name: string;
  type: string;
  readOnly: boolean;
  missing: string[]; // envs de credencial ausentes
}

export interface Connection {
  info: ConnectionInfo;
  create: () => DatabasePort; // lazy: só conecta no primeiro uso
}
