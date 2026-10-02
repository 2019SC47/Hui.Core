-- ExtJS Game 管理页复用 AdminWeb 已有的 content.game 页面权限；Steam 同步单独拆高风险动作。
with parent as (
    select id from sys_menu where system_code = 'extjs' and code = 'content'
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
    name, route, component, icon, sort, visible, enabled, created_at)
select md5('aster.seed.extjs.menu.content.game')::uuid, parent.id, 'extjs', 'community',
       'content.game', 'content.game', '游戏管理', 'game/index', 'game/Index', 'x-fa fa-gamepad', 75,
       true, true, now()
from parent
on conflict (system_code, code) do update
set parent_id = excluded.parent_id,
    business_system_code = excluded.business_system_code,
    permission_code = excluded.permission_code,
    name = excluded.name,
    route = excluded.route,
    component = excluded.component,
    icon = excluded.icon,
    sort = excluded.sort,
    visible = true,
    enabled = true,
    updated_at = now();

insert into sys_function_action(id, menu_id, code, name, description, enabled, created_at)
select md5('aster.action.content.game.sync')::uuid, menu.id, 'content.game.sync',
       '同步 Steam 目录', '从 Steam 官方目录执行一次游戏目录同步', true, now()
from sys_menu menu
where menu.system_code = 'extjs' and menu.code = 'content.game'
on conflict (code) do update
set menu_id = excluded.menu_id,
    name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

insert into sys_menu_button(id, menu_id, code, name, sort, enabled, created_at)
select md5('aster.button.extjs.content.game.sync')::uuid, menu.id, 'content.game.sync',
       '同步 Steam', 10, true, now()
from sys_menu menu
where menu.system_code = 'extjs' and menu.code = 'content.game'
on conflict (menu_id, code) do update
set name = excluded.name,
    sort = excluded.sort,
    enabled = true,
    updated_at = now();

with role_perm(role_code, permission_code) as (
    values
        ('PLATFORM_OPS', 'content.game'),
        ('PLATFORM_OPS', 'content.game.sync')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, role_perm.permission_code, now()
from role_perm
join sys_role role on role.code = role_perm.role_code
on conflict do nothing;

update sys_api_action
set permission_code = 'content.game.sync', updated_at = now()
where http_method = 'POST' and url like '/api/v1/admin/games%/sync-steam';
