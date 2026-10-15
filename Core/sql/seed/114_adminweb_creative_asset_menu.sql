-- AdminWeb 创作素材治理菜单。权限码已在 113 登记。
with parent as (
    select id from sys_menu where system_code = 'admin' and code = 'community.content' limit 1
), menu_data(code, permission_code, name, route, component, icon, sort) as (
    values ('content.creative-asset', 'creative_asset.manage', '素材治理', 'content/creative-asset', 'content/creative-asset', 'iconfont icon-tupian', 140)
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
    name, route, component, icon, sort, visible, enabled, created_at)
select md5('aster.menu.admin.' || m.code)::uuid, p.id, 'admin', 'community',
       m.code, m.permission_code, m.name, m.route, m.component, m.icon, m.sort, true, true, now()
  from menu_data m
  cross join parent p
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
