-- AdminWeb School 学生事务菜单（A5 第四批：宿舍 / 资助项目 / 资助申请 / 奖惩 / 学籍异动 / 培养方案 / 毕业审查）。
-- 分组 school.student 挂 school.home 下；权限码与 ExtJS 041/044/049 已登记的 sys_api_action 命名对齐。

-- 1. 分组菜单。
with menu_data(business_system_code, code, name, route, icon, sort) as (
    values
        ('school', 'school.student', '学生事务', 'school/student', 'iconfont icon-yonghu', 50)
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

-- 2. 七个叶子菜单。
with menu_data(parent_code, business_system_code, code, name, route, component, icon, sort) as (
    values
        ('school.student', 'school', 'school.student.dormitory', '宿舍管理', 'school/dormitory', 'school/dormitory', 'iconfont icon-jiudian', 10),
        ('school.student', 'school', 'school.student.aid', '资助项目', 'school/aid-programs', 'school/aid-programs', 'iconfont icon-qianbao', 20),
        ('school.student', 'school', 'school.student.aid-application', '资助申请', 'school/aid-applications', 'school/aid-applications', 'iconfont icon-shenqing', 30),
        ('school.student', 'school', 'school.student.award-discipline', '学生奖惩', 'school/award-disciplines', 'school/award-disciplines', 'iconfont icon-jiangbei', 40),
        ('school.student', 'school', 'school.student.academic-change', '学籍异动', 'school/academic-changes', 'school/academic-changes', 'iconfont icon-arrows-rotate', 50),
        ('school.student', 'school', 'school.student.training-plan', '培养方案', 'school/training-plans', 'school/training-plans', 'iconfont icon-book', 60),
        ('school.student', 'school', 'school.student.graduation-check', '毕业审核', 'school/graduation-checks', 'school/graduation-checks', 'iconfont icon-biye', 70)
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

-- 3. 授权：SYSTEM_ADMIN 与 PLATFORM_OPS。
with role_perm(role_code, permission_code) as (
    values
        ('SYSTEM_ADMIN', 'school.student.dormitory'),
        ('SYSTEM_ADMIN', 'school.student.aid'),
        ('SYSTEM_ADMIN', 'school.student.aid-application'),
        ('SYSTEM_ADMIN', 'school.student.award-discipline'),
        ('SYSTEM_ADMIN', 'school.student.academic-change'),
        ('SYSTEM_ADMIN', 'school.student.training-plan'),
        ('SYSTEM_ADMIN', 'school.student.graduation-check'),
        ('PLATFORM_OPS', 'school.student.dormitory'),
        ('PLATFORM_OPS', 'school.student.aid'),
        ('PLATFORM_OPS', 'school.student.aid-application'),
        ('PLATFORM_OPS', 'school.student.award-discipline'),
        ('PLATFORM_OPS', 'school.student.academic-change'),
        ('PLATFORM_OPS', 'school.student.training-plan'),
        ('PLATFORM_OPS', 'school.student.graduation-check')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, role_perm.permission_code, now()
  from role_perm
  join sys_role role on role.code = role_perm.role_code
on conflict do nothing;
