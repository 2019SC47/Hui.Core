-- AdminWeb ERP 销售 / 合同菜单与按钮权限，随 A4 收尾（销售订单 / 发货单 / 合同管理）落地。
-- 高风险动作（发货过账 / 合同签署）如后续 ExtJS 复用同一动作码，另行绑定，此处只建 admin 域按钮资源。

-- 1. 分组菜单，挂在 erp.home 下，排在采购（20）与库存（30）之间。
with menu_data(business_system_code, code, name, route, icon, sort) as (
    values
        ('erp', 'erp.sales', '销售与合同', 'erp/sales', 'iconfont icon-shoucangjia1', 25)
), resolved as (
    select d.*,
           md5('aster.menu.admin.' || d.code)::uuid as id,
           parent.id as parent_id
      from menu_data d
      join sys_menu parent
        on parent.system_code = 'admin'
       and parent.code = 'erp.home'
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

-- 2. 叶子菜单，父子关系依赖上一步已落库的分组行。
with menu_data(parent_code, business_system_code, code, permission_code, name, route, component, icon, sort) as (
    values
        ('erp.sales', 'erp', 'erp.sales.order', 'erp.sales.order', '销售订单', 'erp/sales-orders', 'erp/sales-orders', 'iconfont icon-charuwenben', 10),
        ('erp.sales', 'erp', 'erp.sales.delivery', 'erp.sales.delivery', '发货单', 'erp/deliveries', 'erp/deliveries', 'iconfont icon-renwu', 20),
        ('erp.sales', 'erp', 'erp.sales.contract', 'erp.sales.contract', '合同管理', 'erp/contracts', 'erp/contracts', 'iconfont icon-youjian', 30)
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
select id, parent_id, 'admin', business_system_code, code, permission_code,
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

-- 3. 按钮权限资源：sys_menu_button 按菜单维度隔离，不会覆盖 extjs 已有行。
with button_data(menu_code, code, name, sort) as (
    values
        ('erp.sales.delivery', 'erp.sales.delivery.post', '发货过账', 10),
        ('erp.sales.contract', 'erp.sales.contract.sign', '合同签署', 10)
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

-- 4. 授权：SYSTEM_ADMIN 与 PLATFORM_OPS 是 AdminWeb 现有的两类后台角色。
with role_perm(role_code, permission_code) as (
    values
        ('SYSTEM_ADMIN', 'erp.sales.order'),
        ('SYSTEM_ADMIN', 'erp.sales.delivery'),
        ('SYSTEM_ADMIN', 'erp.sales.contract'),
        ('PLATFORM_OPS', 'erp.sales.order'),
        ('PLATFORM_OPS', 'erp.sales.delivery'),
        ('PLATFORM_OPS', 'erp.sales.contract')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, role_perm.permission_code, now()
  from role_perm
  join sys_role role on role.code = role_perm.role_code
on conflict do nothing;
