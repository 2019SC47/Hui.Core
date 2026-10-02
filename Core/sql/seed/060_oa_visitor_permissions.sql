-- OA 访客管理权限。联系方式仅通过本人接口或 oa.visitor.manage 管理端接口返回。
with role_perm(role_code, perm_code) as (
    values
    ('SYSTEM_ADMIN', 'oa.visitor.manage'),
    ('PLATFORM_OPS', 'oa.visitor.manage')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, permission.perm_code, now()
  from role_perm permission
  join sys_role role on role.code = permission.role_code
on conflict do nothing;

update sys_api_action
   set permission_code = 'oa.visitor.manage', updated_at = now()
 where url like '/api/v1/admin/oa/visitors%';
