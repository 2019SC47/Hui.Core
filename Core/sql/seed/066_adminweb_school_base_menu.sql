-- AdminWeb School 基础资料菜单（A5 第一批：学校组织 / 教务资料 / 师生管理）。
-- 基础 CRUD 无过账/审批类高风险动作，不建 sys_menu_button；新增/编辑/删除按菜单权限码控制。

-- 1. 顶级目录与三个分组，全部 admin 域。
with menu_data(code, parent_code, business_system_code, name, route, icon, sort) as (
    values
        ('school.home', null, 'school', '学校管理', 'school', 'iconfont icon-shoucangjia1', 10),
        ('school.org', 'school.home', 'school', '学校组织', 'school/org', 'iconfont icon-jianqiewenjian', 10),
        ('school.academic', 'school.home', 'school', '教务资料', 'school/academic', 'iconfont icon-charuwenben', 20),
        ('school.people', 'school.home', 'school', '师生管理', 'school/people', 'iconfont icon-renwu', 30)
), resolved as (
    select d.*,
           md5('aster.menu.admin.' || d.code)::uuid as id,
           parent.id as parent_id
      from menu_data d
      left join sys_menu parent
        on parent.system_code = 'admin'
       and parent.code = d.parent_code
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

-- 2. 11 个叶子菜单，父子关系依赖上一步已落库的分组行。
with menu_data(parent_code, business_system_code, code, name, route, component, icon, sort) as (
    values
        ('school.org', 'school', 'school.org.school', '学校与校区', 'school/schools', 'school/schools', 'iconfont icon-shoucangjia1', 10),
        ('school.org', 'school', 'school.org.department', '院系部门', 'school/departments', 'school/departments', 'iconfont icon-jianqiewenjian', 20),
        ('school.academic', 'school', 'school.academic.major', '专业管理', 'school/majors', 'school/majors', 'iconfont icon-charuwenben', 10),
        ('school.academic', 'school', 'school.academic.grade', '年级管理', 'school/grades', 'school/grades', 'iconfont icon-youjian', 20),
        ('school.academic', 'school', 'school.academic.class', '行政班管理', 'school/classes', 'school/classes', 'iconfont icon-renwu', 30),
        ('school.academic', 'school', 'school.academic.term', '学期管理', 'school/terms', 'school/terms', 'iconfont icon-shizhong', 40),
        ('school.academic', 'school', 'school.academic.course', '课程管理', 'school/courses', 'school/courses', 'iconfont icon-qiehuan', 50),
        ('school.academic', 'school', 'school.academic.classroom', '教室管理', 'school/classrooms', 'school/classrooms', 'iconfont icon-shuangjiantou1', 60),
        ('school.people', 'school', 'school.people.teacher', '教师管理', 'school/teachers', 'school/teachers', 'iconfont icon-renwu', 10),
        ('school.people', 'school', 'school.people.student', '学生管理', 'school/students', 'school/students', 'iconfont icon-charuwenben', 20),
        ('school.people', 'school', 'school.people.account-binding', '师生账号绑定', 'school/account-bindings', 'school/account-bindings', 'iconfont icon-cc-yes', 30)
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

-- 3. 授权：SYSTEM_ADMIN 与 PLATFORM_OPS 是 AdminWeb 现有的两类后台角色。
with role_perm(role_code, permission_code) as (
    values
        ('SYSTEM_ADMIN', 'school.org.school'),
        ('SYSTEM_ADMIN', 'school.org.department'),
        ('SYSTEM_ADMIN', 'school.academic.major'),
        ('SYSTEM_ADMIN', 'school.academic.grade'),
        ('SYSTEM_ADMIN', 'school.academic.class'),
        ('SYSTEM_ADMIN', 'school.academic.term'),
        ('SYSTEM_ADMIN', 'school.academic.course'),
        ('SYSTEM_ADMIN', 'school.academic.classroom'),
        ('SYSTEM_ADMIN', 'school.people.teacher'),
        ('SYSTEM_ADMIN', 'school.people.student'),
        ('SYSTEM_ADMIN', 'school.people.account-binding'),
        ('PLATFORM_OPS', 'school.org.school'),
        ('PLATFORM_OPS', 'school.org.department'),
        ('PLATFORM_OPS', 'school.academic.major'),
        ('PLATFORM_OPS', 'school.academic.grade'),
        ('PLATFORM_OPS', 'school.academic.class'),
        ('PLATFORM_OPS', 'school.academic.term'),
        ('PLATFORM_OPS', 'school.academic.course'),
        ('PLATFORM_OPS', 'school.academic.classroom'),
        ('PLATFORM_OPS', 'school.people.teacher'),
        ('PLATFORM_OPS', 'school.people.student'),
        ('PLATFORM_OPS', 'school.people.account-binding')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, role_perm.permission_code, now()
  from role_perm
  join sys_role role on role.code = role_perm.role_code
on conflict do nothing;
