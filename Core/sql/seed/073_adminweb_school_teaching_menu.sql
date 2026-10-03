-- AdminWeb School 教学运行菜单（A5 第二批：开课计划 / 教学班 / 排课 / 选课）。
-- 权限码与 ExtJS 侧对齐为 school.teaching.*（与 025500 收口口径及 ExtJS P4.55 的 sys_api_action 映射建议一致）。
-- 顺带补 school.academic.term 菜单上的「设为当前学期」按钮资源（Core 067 只登记了 sys_function_action，无菜单绑定）。

-- 1. 分组菜单，挂在 school.home 下。
with menu_data(business_system_code, code, name, route, icon, sort) as (
    values
        ('school', 'school.teaching', '教学运行', 'school/teaching', 'iconfont icon-qiehuan', 40)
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
       name, route, null, icon, sort, true, true, now()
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

-- 2. 四个叶子菜单。
with menu_data(parent_code, business_system_code, code, name, route, component, icon, sort) as (
    values
        ('school.teaching', 'school', 'school.teaching.offering', '开课计划', 'school/offerings', 'school/offerings', 'iconfont icon-charuwenben', 10),
        ('school.teaching', 'school', 'school.teaching.class', '教学班管理', 'school/teaching-classes', 'school/teaching-classes', 'iconfont icon-renwu', 20),
        ('school.teaching', 'school', 'school.teaching.schedule', '排课管理', 'school/schedules', 'school/schedules', 'iconfont icon-shizhong', 30),
        ('school.teaching', 'school', 'school.teaching.enrollment', '选课管理', 'school/enrollments', 'school/enrollments', 'iconfont icon-shoucangjia1', 40)
), resolved as (
    select d.*,
           md5('aster.menu.admin.' || d.code)::uuid as id,
           parent.id as parent_id
      from menu_data d
      join sys_menu parent
        on parent.system_code = 'admin'
       and parent.code = d.parent_code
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

-- 3. 「设为当前学期」按钮资源，挂 school.academic.term 菜单（与 067 的 sys_function_action 同码）。
with button_data(menu_code, code, name, sort) as (
    values
        ('school.academic.term', 'school.academic.term.set-current', '设为当前学期', 10)
)
insert into sys_menu_button(id, menu_id, code, name, sort, enabled, created_at)
select md5('aster.button.admin.' || button.code)::uuid, menu.id, button.code, button.name, button.sort, true, now()
  from button_data button
  join sys_menu menu on menu.system_code = 'admin' and menu.code = button.menu_code
on conflict (menu_id, code) do update
set name = excluded.name,
    sort = excluded.sort,
    enabled = true,
    updated_at = now();

-- 4. 授权：SYSTEM_ADMIN 与 PLATFORM_OPS。
with role_perm(role_code, permission_code) as (
    values
        ('SYSTEM_ADMIN', 'school.teaching.offering'),
        ('SYSTEM_ADMIN', 'school.teaching.class'),
        ('SYSTEM_ADMIN', 'school.teaching.schedule'),
        ('SYSTEM_ADMIN', 'school.teaching.enrollment'),
        ('PLATFORM_OPS', 'school.teaching.offering'),
        ('PLATFORM_OPS', 'school.teaching.class'),
        ('PLATFORM_OPS', 'school.teaching.schedule'),
        ('PLATFORM_OPS', 'school.teaching.enrollment')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, role_perm.permission_code, now()
  from role_perm
  join sys_role role on role.code = role_perm.role_code
on conflict do nothing;
