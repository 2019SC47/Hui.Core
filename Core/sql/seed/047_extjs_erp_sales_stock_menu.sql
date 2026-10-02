-- ExtJS ERP 已落地页面菜单收口：销售订单/发货、仓间调拨、库存余额和库存流水。
with menu_data(parent_code, code, permission_code, name, route, component, icon, sort) as (
    values
        ('erp.home', 'erp.sales.order', 'erp.sales.order', '销售订单', 'erp/sales/order', 'erp/sales/Order', 'iconfont icon-zu', 140),
        ('erp.home', 'erp.sales.delivery', 'erp.sales.delivery', '销售发货', 'erp/sales/delivery', 'erp/sales/Delivery', 'iconfont icon-fahuo', 150),
        (null, 'erp.stock', 'erp.stock', '库存管理', 'erp/stock', null, 'x-fa fa-boxes-stacked', 160),
        ('erp.stock', 'erp.stock.transfer', 'erp.stock.transfer', '仓间调拨', 'erp/stock/transfer', 'erp/stock/Transfer', 'x-fa fa-right-left', 10),
        ('erp.stock', 'erp.stock.inventory', 'erp.stock.inventory', '库存余额', 'erp/stock/inventory', 'erp/stock/Inventory', 'x-fa fa-cubes', 30),
        ('erp.stock', 'erp.stock.flow', 'erp.stock.flow', '库存流水', 'erp/stock/flow', 'erp/stock/Flows', 'x-fa fa-arrow-right-arrow-left', 40)
), resolved as (
    select data.*,
           md5('aster.menu.extjs.' || data.code)::uuid as id,
           case when data.parent_code is null then null else md5('aster.menu.extjs.' || data.parent_code)::uuid end as parent_id
      from menu_data data
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
    name, route, component, icon, sort, visible, enabled, created_at)
select id, parent_id, 'extjs', 'erp', code, permission_code,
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

update sys_function_action action
   set menu_id = menu.id, updated_at = now()
  from sys_menu menu
 where menu.system_code = 'extjs'
   and ((action.code = 'erp.sales.delivery.post' and menu.code = 'erp.sales.delivery')
     or (action.code = 'erp.stock.transfer.post' and menu.code = 'erp.stock.transfer'));

with button_data(code, name, menu_code, sort) as (
    values
        ('erp.sales.delivery.post', '发货过账', 'erp.sales.delivery', 10),
        ('erp.stock.transfer.post', '调拨过账', 'erp.stock.transfer', 10)
)
insert into sys_menu_button(id, menu_id, code, name, sort, enabled, created_at)
select md5('aster.button.extjs.' || button.code)::uuid, menu.id, button.code, button.name, button.sort, true, now()
  from button_data button
  join sys_menu menu on menu.system_code = 'extjs' and menu.code = button.menu_code
on conflict (menu_id, code) do update
set name = excluded.name,
    sort = excluded.sort,
    enabled = true,
    updated_at = now();
