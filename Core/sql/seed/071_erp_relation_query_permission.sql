-- ERP 单据联查公共权限。不创建独立菜单，由各业务单据页复用。
insert into sys_function_action(id, code, name, description, enabled, created_at)
values (
    md5('aster.action.erp.relation.query')::uuid,
    'erp.relation.query',
    'ERP单据联查',
    '查询ERP业务单据上下游、来源行、数量金额与执行链路',
    true,
    now()
)
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

with role_perm(role_code, perm_code) as (
    values
        ('SYSTEM_ADMIN', 'erp.relation.query'),
        ('PLATFORM_OPS', 'erp.relation.query')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, permission.perm_code, now()
  from role_perm permission
  join sys_role role on role.code = permission.role_code
on conflict do nothing;

update sys_api_action
   set permission_code = 'erp.relation.query', updated_at = now()
 where http_method = 'GET'
   and url like '/api/v1/admin/erp/documents/%/relations';
