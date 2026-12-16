/** "schema.tabela" -> [schema, tabela]; "tabela" -> [undefined, tabela]. */
export function splitTable(table: string): [string | undefined, string] {
  const i = table.lastIndexOf('.');
  return i < 0 ? [undefined, table] : [table.slice(0, i), table.slice(i + 1)];
}
