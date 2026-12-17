import pkg from '../package.json' with { type: 'json' };
import { startMcpServer } from './adapters/inbound/mcp/server.ts';
import { createAdapter, initDrivers } from './bootstrap/adapter-factory.ts';
import { closeOnExit, fatal, handleCrashes } from './bootstrap/lifecycle.ts';
import { loadConfig } from './bootstrap/load-config.ts';
import { DatabaseService } from './core/services/database.service.ts';

handleCrashes();
const { resolved, logSql, oracleLibDir } = await loadConfig(pkg).catch(fatal('falha na configuração'));
await initDrivers(resolved, { oracleLibDir });

const service = new DatabaseService(new Map(resolved.map((c) => [c.name, {
  info: { name: c.name, type: c.config.type, readOnly: c.options.readOnly, missing: c.missing, confirmRows: c.confirmRows },
  create: () => createAdapter(c),
}])));

closeOnExit(service);
await startMcpServer(service, { name: pkg.name, version: pkg.version, logSql });
