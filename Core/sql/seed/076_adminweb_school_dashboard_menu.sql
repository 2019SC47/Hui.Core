-- AdminWeb School 概览菜单（A5 收尾：School Dashboard）。
-- 学校级概览页，挂 school.home 直下，权限码 school.dashboard（Core 端点 /admin/school/dashboard/**）。

-- 1. 叶子菜单。
with menu_data(business_system_code, code, name, route, component, icon, sort) as (
    values
        ('school', 'school.dashboard', 'School 概览', 'school/dashboard', 'school/dashboard', 'iconfont icon-shuju', 5)
), resolved as (
    select d.*,
           md5('aster.menu.admin.' || d.code)::uuid as id,
           parent.id as parent_id
      from menu_data d
      join sys_menu parent
        on parent.system_code = 'admin'
       and parent.code = 'school.home'
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
    name, route, component, icon, sort, visible, enabled, created_at)
select id, parent_id, 'admin', business_system_code, code, code,
       name, route, component, icon, sort, true, true, now()
  from resolved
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

-- 2. 授权：SYSTEM_ADMIN 与 PLATFORM_OPS。
with role_perm(role_code, permission_code) as (
    values
        ('SYSTEM_ADMIN', 'school.dashboard'),
        ('PLATFORM_OPS', 'school.dashboard')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, role_perm.permission_code, now()
  from role_perm
  join sys_role role on role.code = role_perm.role_code
on conflict do nothing;
