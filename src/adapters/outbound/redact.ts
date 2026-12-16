/** Erros de driver podem citar host/URL/senha; nunca devolvê-los ao cliente nem ao log. */
export function redact(message: string, secrets: (string | undefined)[]): string {
  return secrets.filter((s): s is string => !!s && s.length > 2)
    .reduce((msg, secret) => msg.split(secret).join('***'), message);
}
