-- AdminWeb School 教学运行操作菜单（A5 第三批：课次 / 考勤 / 请假 / 考试 / 课程成绩）。
-- 挂 school.teaching 分组下；权限码沿用 school.teaching-operation.* 命名（与 073 的 school.teaching.* 同风格）。
-- 课程成绩页 component 为 school/course-grades（school/grades 已被 A5 第一批「年级管理」占用）。

-- 1. 五个叶子菜单。
with menu_data(parent_code, business_system_code, code, name, route, component, icon, sort) as (
    values
        ('school.teaching', 'school', 'school.teaching-operation.session', '课次管理', 'school/sessions', 'school/sessions', 'iconfont icon-rili', 50),
        ('school.teaching', 'school', 'school.teaching-operation.attendance', '考勤管理', 'school/attendance', 'school/attendance', 'iconfont icon-daka', 60),
        ('school.teaching', 'school', 'school.teaching-operation.leave', '请假管理', 'school/leaves', 'school/leaves', 'iconfont icon-shenpi', 70),
        ('school.teaching', 'school', 'school.teaching-operation.exam', '考试管理', 'school/exams', 'school/exams', 'iconfont icon-bianji', 80),
        ('school.teaching', 'school', 'school.teaching-operation.grade', '成绩管理', 'school/course-grades', 'school/course-grades', 'iconfont icon-chengji', 90)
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

-- 2. 按钮资源（生成课次 / 成绩提交发布更正）。
with button_data(menu_code, code, name, sort) as (
    values
        ('school.teaching-operation.session', 'school.teaching-operation.session.generate', '按课表生成', 10),
        ('school.teaching-operation.grade', 'school.teaching-operation.grade.scheme', '成绩构成', 10),
        ('school.teaching-operation.grade', 'school.teaching-operation.grade.submit', '提交成绩', 20),
        ('school.teaching-operation.grade', 'school.teaching-operation.grade.publish', '发布成绩', 30),
        ('school.teaching-operation.grade', 'school.teaching-operation.grade.correct', '成绩更正', 40)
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

-- 3. 授权：SYSTEM_ADMIN 与 PLATFORM_OPS。
with role_perm(role_code, permission_code) as (
    values
        ('SYSTEM_ADMIN', 'school.teaching-operation.session'),
        ('SYSTEM_ADMIN', 'school.teaching-operation.attendance'),
        ('SYSTEM_ADMIN', 'school.teaching-operation.leave'),
        ('SYSTEM_ADMIN', 'school.teaching-operation.exam'),
        ('SYSTEM_ADMIN', 'school.teaching-operation.grade'),
        ('PLATFORM_OPS', 'school.teaching-operation.session'),
        ('PLATFORM_OPS', 'school.teaching-operation.attendance'),
        ('PLATFORM_OPS', 'school.teaching-operation.leave'),
        ('PLATFORM_OPS', 'school.teaching-operation.exam'),
        ('PLATFORM_OPS', 'school.teaching-operation.grade')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, role_perm.permission_code, now()
  from role_perm
  join sys_role role on role.code = role_perm.role_code
on conflict do nothing;
