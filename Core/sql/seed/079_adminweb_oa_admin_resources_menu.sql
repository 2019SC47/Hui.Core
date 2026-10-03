-- AdminWeb OA 行政资源管理菜单（A3 剩余批次：印章 / 用品 / 证照 / 资产 / 车辆 / 访客 / 公文）。
-- 挂 026 已有 oa.admin（行政管理）分组下；权限码按 adminweb 系列惯例 = 菜单 code。
-- 不重建 sys_function_action 编码，避免覆盖既有绑定。

-- 1. 七个叶子菜单。
with menu_data(code, name, route, component, icon, sort) as (
    values
        ('oa.official-document', '公文管理', 'oa/official-documents', 'oa/official-documents', 'iconfont icon-bianji', 40),
        ('oa.seal', '印章管理', 'oa/seals', 'oa/seals', 'iconfont icon-shouquan', 50),
        ('oa.supply', '办公用品', 'oa/supplies', 'oa/supplies', 'iconfont icon-shuju', 60),
        ('oa.certificate', '证照管理', 'oa/certificates', 'oa/certificates', 'iconfont icon-zhengshu', 70),
        ('oa.asset', '资产管理', 'oa/assets', 'oa/assets', 'iconfont icon-zichan', 80),
        ('oa.vehicle', '车辆与派车', 'oa/vehicles', 'oa/vehicles', 'iconfont icon-jiaohu', 90),
        ('oa.visitor', '访客登记', 'oa/visitors', 'oa/visitors', 'iconfont icon-yonghu', 100)
), resolved as (
    select d.*,
           md5('aster.menu.admin.' || d.code)::uuid as id,
           parent.id as parent_id
      from menu_data d
      join sys_menu parent
        on parent.system_code = 'admin'
       and parent.code = 'oa.admin'
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
    name, route, component, icon, sort, visible, enabled, created_at)
select id, parent_id, 'admin', 'oa', code, code,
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

-- 2. 按钮资源：仅签发 / 归档 / 发放三类高风险动作。
with button_data(menu_code, code, name, sort) as (
    values
        ('oa.official-document', 'oa.official-document.issue', '签发公文', 10),
        ('oa.official-document', 'oa.official-document.archive', '归档公文', 20),
        ('oa.supply', 'oa.supply.issue', '领用发放', 10)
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
        ('SYSTEM_ADMIN', 'oa.official-document'),
        ('SYSTEM_ADMIN', 'oa.seal'),
        ('SYSTEM_ADMIN', 'oa.supply'),
        ('SYSTEM_ADMIN', 'oa.certificate'),
        ('SYSTEM_ADMIN', 'oa.asset'),
        ('SYSTEM_ADMIN', 'oa.vehicle'),
        ('SYSTEM_ADMIN', 'oa.visitor'),
        ('PLATFORM_OPS', 'oa.official-document'),
        ('PLATFORM_OPS', 'oa.seal'),
        ('PLATFORM_OPS', 'oa.supply'),
        ('PLATFORM_OPS', 'oa.certificate'),
        ('PLATFORM_OPS', 'oa.asset'),
        ('PLATFORM_OPS', 'oa.vehicle'),
        ('PLATFORM_OPS', 'oa.visitor')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, role_perm.permission_code, now()
  from role_perm
  join sys_role role on role.code = role_perm.role_code
on conflict do nothing;
