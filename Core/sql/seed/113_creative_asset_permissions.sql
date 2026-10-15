-- 113_creative_asset_permissions.sql: 创作素材平台权限登记

insert into sys_api_action (
    id, system_code, business_system_code, name, permission_code,
    http_method, api_path, is_public, enabled, created_at)
values
    (md5('aster.api.admin.creative_asset.manage.get')::uuid, 'admin', 'community', '素材管理-查询', 'creative_asset.manage', 'GET', '/api/v1/admin/creative-assets', false, true, now()),
    (md5('aster.api.admin.creative_asset.manage.status')::uuid, 'admin', 'community', '素材管理-状态治理', 'creative_asset.manage', 'POST', '/api/v1/admin/creative-assets/*/status', false, true, now())
on conflict (id) do update set
    permission_code = excluded.permission_code,
    http_method = excluded.http_method,
    api_path = excluded.api_path,
    enabled = excluded.enabled;

insert into sys_role_permission (id, role_id, permission_code, created_at)
select
    md5('aster.role_perm.admin.' || p.code)::uuid,
    r.id,
    p.code,
    now()
from sys_role r
cross join (
    values
        ('creative_asset.manage')
) as p(code)
where r.code = 'ADMINISTRATOR'
on conflict (role_id, permission_code) do nothing;
