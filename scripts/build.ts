// bun run build: gera dist/sefaz-db-mcp.exe, arquivo único com o binário Thick do oracledb dentro.
// Com BUILD_INSTANT_CLIENT_DIR (pasta do Instant Client descompactado), embute também o Instant Client:
// o Thick funciona sem instalar nada na máquina. Sem ela, o Thick depende de ORACLE_LIB_DIR em quem roda.
import { $, Glob } from 'bun';

const scan = (pattern: string, cwd: string) => [...new Glob(pattern).scanSync({ cwd, absolute: true })];

const node = scan('oracledb-*-win32-x64.node', 'node_modules/oracledb/build/Release');
if (node.length !== 1) throw new Error(`esperava 1 binário win32-x64 do oracledb, achei ${node.length}`);

const icDir = process.env.BUILD_INSTANT_CLIENT_DIR;
// só o que o OCI carrega (+ licença, exigida para redistribuir); .sym, .jar e .exe ficam de fora
const ic = icDir ? scan('{*.dll,*_LICENSE}', icDir) : [];
if (icDir && !ic.some((f) => /[\\/]oci\.dll$/i.test(f))) throw new Error(`BUILD_INSTANT_CLIENT_DIR sem oci.dll: ${icDir}`);

await $`bun build --compile --target=bun-windows-x64 --minify --sourcemap --bytecode --format=esm --no-compile-autoload-dotenv --no-compile-autoload-bunfig --asset-naming=[name].[ext] --loader .dll:file --loader .node:file src/main.ts ${node} ${ic} --outfile dist/sefaz-db-mcp.exe`;
// o --sourcemap gera um .js.map vazio por arquivo embutido; só o do main.js serve
for (const map of scan('*.js.map', 'dist')) if (!map.endsWith('main.js.map')) await $`rm ${map}`;
console.log(icDir ? `Instant Client embutido: ${ic.length} arquivos de ${icDir}` : 'sem Instant Client embutido (defina BUILD_INSTANT_CLIENT_DIR para embutir)');
