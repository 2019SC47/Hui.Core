-- OA 第一阶段管理权限。
-- OA 普通员工接口只要求登录；/api/v1/admin/oa/** 使用 oa.manage。

with role_perm(role_code, perm_code) as (
    values
    ('SYSTEM_ADMIN', 'oa.manage'),
    ('PLATFORM_OPS', 'oa.manage')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select r.id, p.perm_code, now()
  from role_perm p
  join sys_role r on r.code = p.role_code
on conflict do nothing;

-- 若 Host 已经同步出 OA API Action，则立即补权限码；若尚未同步，
-- ApiActionSyncService 会按 /api/v1/admin/oa 路由自动填 oa.manage。
update sys_api_action
   set permission_code = 'oa.manage', updated_at = now()
 where url like '/api/v1/admin/oa%'
   and coalesce(permission_code, '') = '';
