/** Erros de driver podem citar host/URL/senha; nunca devolvê-los ao cliente nem ao log. */
export function redact(message: string, secrets: (string | undefined)[]): string {
  return secrets.filter((s): s is string => !!s && s.length > 2)
    .reduce((msg, secret) => msg.split(secret).join('***'), message);
}

/** "schema.tabela" -> [schema, tabela]; "tabela" -> [undefined, tabela]. */
export function splitTable(table: string): [string | undefined, string] {
  const i = table.lastIndexOf('.');
  return i < 0 ? [undefined, table] : [table.slice(0, i), table.slice(i + 1)];
}
