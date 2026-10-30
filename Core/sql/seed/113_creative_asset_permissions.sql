-- 113_creative_asset_permissions.sql: 创作素材平台治理权限
-- 与 109/110 同批范式：sys_api_action 的行由 ApiActionSyncService 启动时登记，此处只按路由补权限码。

insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, 'creative_asset.manage', now()
  from sys_role role
 where role.code in ('SYSTEM_ADMIN', 'COMMUNITY_ADMIN', 'CONTENT_ADMIN')
on conflict do nothing;

update sys_api_action
   set permission_code = 'creative_asset.manage', updated_at = now()
 where url like '/api/v1/admin/creative-assets%';
