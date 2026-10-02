-- OA 资产管理权限。用户借还由资产保管员身份校验，不另造后台权限。
with role_perm(role_code, perm_code) as (
    values
    ('SYSTEM_ADMIN', 'oa.asset.manage'),
    ('PLATFORM_OPS', 'oa.asset.manage')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, permission.perm_code, now()
  from role_perm permission
  join sys_role role on role.code = permission.role_code
on conflict do nothing;

update sys_api_action
   set permission_code = 'oa.asset.manage', updated_at = now()
 where url like '/api/v1/admin/oa/assets%';
