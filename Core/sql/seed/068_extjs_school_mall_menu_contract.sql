-- ExtJS School / Mall 待开发页菜单契约。
-- 只登记稳定的菜单码、路由、组件和权限；客户端页面不存在时保持隐藏停用，避免产生死链接。

-- 1. School 三个学生事务管理域。对应权限已在 041/044/049 中登记。
with menu_data(parent_code, code, permission_code, name, route, component, icon, sort) as (
    values
        ('school.student', 'school.student.award-discipline', 'school.student.award-discipline', '学生奖惩', 'school/student/award-discipline', 'school/student/AwardDiscipline', 'x-fa fa-medal', 40),
        ('school.student', 'school.student.aid', 'school.student.aid', '奖学金与资助', 'school/student/aid', 'school/student/Aid', 'x-fa fa-hand-holding-heart', 50),
        ('school.student', 'school.student.graduation', 'school.student.graduation', '毕业资格', 'school/student/graduation', 'school/student/Graduation', 'x-fa fa-graduation-cap', 60)
), resolved as (
    select d.*, parent.id as parent_id
    from menu_data d
    join sys_menu parent on parent.system_code = 'extjs' and parent.code = d.parent_code
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
    name, route, component, icon, sort, visible, enabled, created_at)
select md5('aster.menu.extjs.' || code)::uuid, parent_id, 'extjs', 'school', code, permission_code,
       name, route, component, icon, sort, false, false, now()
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
    updated_at = now();

-- 2. Mall 管理域。MallAdminController 继续统一使用 mall.manage 权限。
with menu_data(parent_code, code, permission_code, name, route, component, icon, sort) as (
    values
        (null, 'mall.manage', 'mall.manage', '商城管理', 'mall', null, 'x-fa fa-shopping-bag', 70),
        ('mall.manage', 'mall.base', 'mall.manage', '商城基础资料', 'mall/base', 'mall/Base', 'x-fa fa-list', 10),
        ('mall.manage', 'mall.product', 'mall.manage', '商品管理', 'mall/product', 'mall/Product', 'x-fa fa-box', 20),
        ('mall.manage', 'mall.order', 'mall.manage', '订单管理', 'mall/order', 'mall/Order', 'x-fa fa-receipt', 30),
        ('mall.manage', 'mall.after-sale', 'mall.manage', '售后治理', 'mall/after-sale', 'mall/AfterSale', 'x-fa fa-rotate-left', 40)
), resolved as (
    select d.*,
           case when d.parent_code is null then null else md5('aster.menu.extjs.' || d.parent_code)::uuid end as parent_id
    from menu_data d
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
    name, route, component, icon, sort, visible, enabled, created_at)
select md5('aster.menu.extjs.' || code)::uuid, parent_id, 'extjs', 'mall', code, permission_code,
       name, route, component, icon, sort, false, false, now()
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
    updated_at = now();

-- SYSTEM_ADMIN 可直接接管 Mall；页面真正落地后只需启用对应菜单，不再改权限码。
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, 'mall.manage', now()
from sys_role role
where role.code = 'SYSTEM_ADMIN'
on conflict do nothing;

update sys_api_action
set permission_code = 'mall.manage', updated_at = now()
where url like '/api/v1/admin/mall%';
