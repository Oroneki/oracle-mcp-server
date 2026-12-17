export const LIST_TABLES = `
  select owner, object_name as table_name, object_type from all_objects
   where object_type in ('TABLE', 'VIEW') and owner = nvl(upper(:s), user)
   order by object_name`;

export const DESCRIBE_TABLE = `
  select column_name, data_type, data_length, data_precision, data_scale, nullable from all_tab_columns
   where owner = nvl(upper(:o), user) and table_name in (:t, upper(:t))
   order by column_id`;

// leitura completa: tamanho da tabela pelas estatísticas; senão, a cardinalidade do plano
export const EXPLAIN_STEPS = `
  select p.object_owner || '.' || p.object_name as tbl,
         case when p.options = 'FULL' then 1 else 0 end as full_scan,
         case when p.options = 'FULL' then coalesce(t.num_rows, p.cardinality) else p.cardinality end as n
    from plan_table p left join all_tables t on t.owner = p.object_owner and t.table_name = p.object_name
   where p.statement_id = :id and p.operation = 'TABLE ACCESS'`;
