-- 115_game_mod_permissions.sql: 游戏模组社区治理权限
-- 与 109/110 同批范式：sys_api_action 的行由 ApiActionSyncService 启动时登记，此处只按路由补权限码。

insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, 'game.mod.manage', now()
  from sys_role role
 where role.code in ('SYSTEM_ADMIN', 'COMMUNITY_ADMIN', 'CONTENT_ADMIN')
on conflict do nothing;

update sys_api_action
   set permission_code = 'game.mod.manage', updated_at = now()
 where url like '/api/v1/admin/mods%';
