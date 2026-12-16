const TOKENS = /'(?:[^']|'')*'|"(?:[^"]|"")*"|--[^\n]*|\/\*[\s\S]*?\*\//g;
const READ_ONLY_START = /^(select|with|show|describe|desc|explain)\b/i;

/** SQL sem comentários e com literais vazios: só a estrutura, para inspecionar. */
export const stripSql = (sql: string) => sql.replace(TOKENS, (t) => (t.startsWith("'") || t.startsWith('"') ? "''" : ' ')).trim().replace(/;\s*$/, '');

/** 1ª barreira (o adapter ainda força leitura no banco): uma instrução só, começando com palavra de leitura. */
export function assertReadOnly(sql: string): void {
  const clean = stripSql(sql);
  if (clean.includes(';')) throw new Error('Envie uma instrução por chamada');
  if (!READ_ONLY_START.test(clean)) throw new Error('Conexão somente leitura: use SELECT, WITH, SHOW, DESCRIBE ou EXPLAIN');
}
