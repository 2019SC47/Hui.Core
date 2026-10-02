-- OA 用印运行时权限。客户端页面落地前不提前创建菜单。
insert into sys_function_action(id, code, name, description, enabled, created_at)
values
    (md5('aster.action.oa.seal.execute')::uuid,
     'oa.seal.execute', '执行用印', '对审批通过的用印申请登记实际用印事实', true, now())
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

with role_perm(role_code, perm_code) as (
    values
    ('SYSTEM_ADMIN', 'oa.seal.manage'),
    ('SYSTEM_ADMIN', 'oa.seal.execute'),
    ('PLATFORM_OPS', 'oa.seal.manage'),
    ('PLATFORM_OPS', 'oa.seal.execute')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, permission.perm_code, now()
  from role_perm permission
  join sys_role role on role.code = permission.role_code
on conflict do nothing;

update sys_api_action
   set permission_code = 'oa.seal.manage', updated_at = now()
 where url like '/api/v1/admin/oa/seals%'
    or url like '/api/v1/admin/oa/seal-requests%';

update sys_api_action
   set permission_code = 'oa.seal.execute', updated_at = now()
 where http_method = 'POST'
   and url like '/api/v1/admin/oa/seal-requests/%/execute';
