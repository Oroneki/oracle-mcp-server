const CURRENT_DB = `if({db:String} = '', currentDatabase(), {db:String})`;

export const LIST_TABLES = `
  SELECT database, name AS table_name, engine FROM system.tables
   WHERE database = ${CURRENT_DB}
   ORDER BY name`;

export const DESCRIBE_TABLE = `
  SELECT name, type, default_kind, default_expression, comment FROM system.columns
   WHERE database = ${CURRENT_DB} AND table = {t:String}
   ORDER BY position`;
