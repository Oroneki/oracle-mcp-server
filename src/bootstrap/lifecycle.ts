import type { DatabaseService } from '../core/services/database.service.ts';
import { log } from '../shared/logger.ts';

export const fatal = (msg: string) => (e: unknown): never => {
  log.error(msg, { error: e });
  process.exit(1);
};

export function handleCrashes() {
  process.on('uncaughtException', fatal('exceção não tratada'));
  process.on('unhandledRejection', fatal('promise rejeitada sem tratamento'));
}

/** Fecha os pools uma vez só, seja por sinal ou porque o cliente MCP saiu. */
export function closeOnExit(service: DatabaseService) {
  let closing = false;
  const shutdown = (reason: string) => async () => {
    if (closing) return;
    closing = true;
    log.info('encerrando', { reason });
    await service.close().catch((e) => log.warn('erro ao fechar conexões', { error: e }));
    process.exit(0);
  };
  process.on('SIGINT', shutdown('SIGINT'));
  process.on('SIGTERM', shutdown('SIGTERM'));
  process.stdin.on('end', shutdown('stdin fechado'));
}
