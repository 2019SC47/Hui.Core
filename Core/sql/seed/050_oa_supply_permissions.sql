-- OA 办公用品管理与高风险发放 / 补库存权限。客户端页面未完成前不创建占位菜单。
insert into sys_function_action(id, code, name, description, enabled, created_at)
values
    (md5('aster.action.oa.supply.stock-in')::uuid,
     'oa.supply.stock-in', '用品补库存', '增加办公用品可领用库存并追加库存流水', true, now()),
    (md5('aster.action.oa.supply.issue')::uuid,
     'oa.supply.issue', '用品发放', '审批通过后实际发放办公用品并扣减库存', true, now())
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

with role_perm(role_code, perm_code) as (
    values
    ('SYSTEM_ADMIN', 'oa.supply.manage'),
    ('SYSTEM_ADMIN', 'oa.supply.stock-in'),
    ('SYSTEM_ADMIN', 'oa.supply.issue'),
    ('PLATFORM_OPS', 'oa.supply.manage'),
    ('PLATFORM_OPS', 'oa.supply.stock-in'),
    ('PLATFORM_OPS', 'oa.supply.issue')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, permission.perm_code, now()
  from role_perm permission
  join sys_role role on role.code = permission.role_code
on conflict do nothing;

update sys_api_action
   set permission_code = 'oa.supply.manage', updated_at = now()
 where url like '/api/v1/admin/oa/supplies%'
    or url like '/api/v1/admin/oa/supply-requests%'
    or url like '/api/v1/admin/oa/supply-flows%';

update sys_api_action
   set permission_code = 'oa.supply.stock-in', updated_at = now()
 where http_method = 'POST' and url like '/api/v1/admin/oa/supplies/%/receive';

update sys_api_action
   set permission_code = 'oa.supply.issue', updated_at = now()
 where http_method = 'POST' and url like '/api/v1/admin/oa/supply-requests/%/issue';
