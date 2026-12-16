export type Env = Record<string, string | undefined>;

/** Busca um valor por chave. Hoje: env/registro/.env. Amanhã: um secret manager com a mesma assinatura. */
export type Lookup = (key: string) => string | undefined;
