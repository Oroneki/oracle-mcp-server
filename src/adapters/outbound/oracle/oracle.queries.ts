export const LIST_TABLES = `
  select owner, object_name as table_name, object_type from all_objects
   where object_type in ('TABLE', 'VIEW') and owner = nvl(upper(:s), user)
   order by object_name`;

export const DESCRIBE_TABLE = `
  select column_name, data_type, data_length, data_precision, data_scale, nullable from all_tab_columns
   where owner = nvl(upper(:o), user) and table_name in (:t, upper(:t))
   order by column_id`;
