-- School teaching-operation 权限码收口。
-- 074 曾为 AdminWeb 建立 school.teaching-operation.* 第二套权限码；
-- 运行时、ExtJS 与 School 正式契约使用 school.teaching.* / school.student.leave。

-- 1. 先把任何已分配的旧页面 / 按钮权限迁到正式权限码，避免自定义角色丢权限。
with permission_map(old_code, new_code) as (
    values
        ('school.teaching-operation.session', 'school.teaching.session'),
        ('school.teaching-operation.attendance', 'school.teaching.attendance'),
        ('school.teaching-operation.leave', 'school.student.leave'),
        ('school.teaching-operation.exam', 'school.teaching.exam'),
        ('school.teaching-operation.grade', 'school.teaching.grade'),
        ('school.teaching-operation.session.generate', 'school.teaching.session'),
        ('school.teaching-operation.grade.scheme', 'school.teaching.grade'),
        ('school.teaching-operation.grade.submit', 'school.teaching.grade'),
        ('school.teaching-operation.grade.publish', 'school.grade.publish'),
        ('school.teaching-operation.grade.correct', 'school.grade.correct')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select distinct role_permission.role_id, permission_map.new_code, now()
  from sys_role_permission role_permission
  join permission_map on permission_map.old_code = role_permission.permission_code
on conflict do nothing;

delete from sys_role_permission
 where permission_code like 'school.teaching-operation.%';

-- 2. 复用既有正式菜单码，并更新为 AdminWeb 路由；不再保留第二套 teaching-operation 菜单。
with menu_data(parent_code, code, name, route, component, icon, sort) as (
    values
        ('school.teaching', 'school.teaching.session', '课次管理', 'school/sessions', 'school/sessions', 'iconfont icon-rili', 50),
        ('school.teaching', 'school.teaching.attendance', '考勤管理', 'school/attendance', 'school/attendance', 'iconfont icon-daka', 60),
        ('school.teaching', 'school.student.leave', '请假管理', 'school/leaves', 'school/leaves', 'iconfont icon-shenpi', 70),
        ('school.teaching', 'school.teaching.exam', '考试管理', 'school/exams', 'school/exams', 'iconfont icon-bianji', 80),
        ('school.teaching', 'school.teaching.grade', '成绩管理', 'school/course-grades', 'school/course-grades', 'iconfont icon-chengji', 90)
)
update sys_menu menu
   set parent_id = parent.id,
       business_system_code = 'school',
       permission_code = data.code,
       name = data.name,
       route = data.route,
       component = data.component,
       icon = data.icon,
       sort = data.sort,
       visible = true,
       enabled = true,
       updated_at = now()
  from menu_data data
  join sys_menu parent
    on parent.system_code = 'admin'
   and parent.code = data.parent_code
 where menu.system_code = 'admin'
   and menu.code = data.code;

-- 3. 删除旧菜单按钮和旧菜单。
delete from sys_menu_button button
 using sys_menu menu
 where button.menu_id = menu.id
   and menu.system_code = 'admin'
   and menu.code like 'school.teaching-operation.%';

delete from sys_menu
 where system_code = 'admin'
   and code like 'school.teaching-operation.%';

-- 4. AdminWeb 只登记真正独立授权的成绩发布 / 更正按钮。
with button_data(code, name, sort) as (
    values
        ('school.grade.publish', '发布成绩', 30),
        ('school.grade.correct', '成绩更正', 40)
)
insert into sys_menu_button(id, menu_id, code, name, sort, enabled, created_at)
select md5('aster.button.admin.' || button.code)::uuid,
       menu.id,
       button.code,
       button.name,
       button.sort,
       true,
       now()
  from button_data button
  join sys_menu menu
    on menu.system_code = 'admin'
   and menu.code = 'school.teaching.grade'
on conflict (menu_id, code) do update
set name = excluded.name,
    sort = excluded.sort,
    enabled = true,
    updated_at = now();

-- 5. 标准角色补齐页面权限。高风险 publish/correct 继续沿用 024 的 SYSTEM_ADMIN 授权，不扩大权限面。
with role_perm(role_code, permission_code) as (
    values
        ('SYSTEM_ADMIN', 'school.teaching.session'),
        ('SYSTEM_ADMIN', 'school.teaching.attendance'),
        ('SYSTEM_ADMIN', 'school.student.leave'),
        ('SYSTEM_ADMIN', 'school.teaching.exam'),
        ('SYSTEM_ADMIN', 'school.teaching.grade'),
        ('PLATFORM_OPS', 'school.teaching.session'),
        ('PLATFORM_OPS', 'school.teaching.attendance'),
        ('PLATFORM_OPS', 'school.student.leave'),
        ('PLATFORM_OPS', 'school.teaching.exam'),
        ('PLATFORM_OPS', 'school.teaching.grade')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, role_perm.permission_code, now()
  from role_perm
  join sys_role role on role.code = role_perm.role_code
on conflict do nothing;
