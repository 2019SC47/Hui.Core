-- ExtJS 已落地页面菜单收口：采购收货、采购入库、库存台账与 OA 会议。
with menu_data(parent_code, business_system_code, code, permission_code, name, route, component, icon, sort) as (
    values
        (null, 'erp', 'erp.stock', 'erp.stock', '库存管理', 'erp/stock', null, 'x-fa fa-boxes-stacked', 160),
        ('erp.stock', 'erp', 'erp.stock.goods-receipt', 'erp.stock.goods-receipt', '采购收货', 'erp/stock/goods-receipt', 'erp/stock/GoodsReceipt', 'x-fa fa-truck-ramp-box', 5),
        ('erp.stock', 'erp', 'erp.stock.receipt', 'erp.stock.receipt', '采购入库', 'erp/stock/StockReceipt', 'erp/stock/StockReceipt', 'x-fa fa-warehouse', 6),
        ('erp.stock', 'erp', 'erp.stock.transfer', 'erp.stock.transfer', '仓间调拨', 'erp/stock/transfer', 'erp/stock/Transfer', 'x-fa fa-right-left', 10),
        ('erp.stock', 'erp', 'erp.stock.inventory', 'erp.stock.inventory', '库存余额', 'erp/stock/inventory', 'erp/stock/Inventory', 'x-fa fa-cubes', 20),
        ('erp.stock', 'erp', 'erp.stock.flow', 'erp.stock.flow', '库存流水', 'erp/stock/flow', 'erp/stock/Flows', 'x-fa fa-arrow-right-arrow-left', 30),
        (null, 'oa', 'oa.admin', 'oa.manage', '行政管理', 'oa', null, 'x-fa fa-building', 30),
        ('oa.admin', 'oa', 'oa.meeting', 'oa.manage', '会议管理', 'oa/meetings', 'oa/Meetings', 'x-fa fa-calendar-check', 40)
), resolved as (
    select data.*,
           md5('aster.menu.extjs.' || data.code)::uuid as id,
           case when data.parent_code is null then null else md5('aster.menu.extjs.' || data.parent_code)::uuid end as parent_id
      from menu_data data
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
    name, route, component, icon, sort, visible, enabled, created_at)
select id, parent_id, 'extjs', business_system_code, code, permission_code,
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

-- 036 使用了过渡期 OA 菜单码；正式页面已统一到 oa.admin -> oa.meeting，旧行停用避免重复入口。
update sys_menu
   set visible = false, enabled = false, updated_at = now()
 where system_code = 'extjs'
   and code in ('oa.meetings', 'oa.meeting.view');

with action_data(code, name, description, menu_code) as (
    values
        ('erp.stock.goods-receipt.confirm', '收货确认', '确认采购到货并累计采购订单合格收货量', 'erp.stock.goods-receipt'),
        ('erp.stock.receipt.post', '入库过账', '正式增加库存现存量并记录库存流水', 'erp.stock.receipt'),
        ('oa.meeting.cancel', '取消会议', '管理端取消已排期会议并通知参会人员', 'oa.meeting')
)
insert into sys_function_action(id, menu_id, code, name, description, enabled, created_at)
select md5('aster.action.' || action.code)::uuid, menu.id, action.code, action.name, action.description, true, now()
  from action_data action
  join sys_menu menu on menu.system_code = 'extjs' and menu.code = action.menu_code
on conflict (code) do update
set menu_id = excluded.menu_id,
    name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

-- 取消会议从过渡菜单迁到正式菜单，保留已有按钮 ID 和 API 绑定。
update sys_menu_button button
   set enabled = false, updated_at = now()
  from sys_menu old_menu
 where button.menu_id = old_menu.id
   and old_menu.system_code = 'extjs'
   and old_menu.code = 'oa.meeting.view'
   and button.code = 'oa.meeting.cancel';

update sys_menu_button button
   set menu_id = new_menu.id, enabled = true, updated_at = now()
  from sys_menu old_menu, sys_menu new_menu
 where button.menu_id = old_menu.id
   and old_menu.system_code = 'extjs'
   and old_menu.code = 'oa.meeting.view'
   and new_menu.system_code = 'extjs'
   and new_menu.code = 'oa.meeting'
   and button.code = 'oa.meeting.cancel'
   and not exists (
       select 1 from sys_menu_button current_button
        where current_button.menu_id = new_menu.id
          and current_button.code = button.code);

with button_data(code, name, menu_code, sort) as (
    values
        ('erp.stock.goods-receipt.confirm', '收货确认', 'erp.stock.goods-receipt', 10),
        ('erp.stock.receipt.post', '入库过账', 'erp.stock.receipt', 10),
        ('oa.meeting.cancel', '取消会议', 'oa.meeting', 10)
)
insert into sys_menu_button(id, menu_id, code, name, sort, enabled, created_at)
select coalesce(current_button.id, md5('aster.button.extjs.' || button.menu_code || '.' || button.code)::uuid),
       menu.id, button.code, button.name, button.sort, true, now()
  from button_data button
  join sys_menu menu on menu.system_code = 'extjs' and menu.code = button.menu_code
  left join sys_menu_button current_button on current_button.menu_id = menu.id and current_button.code = button.code
on conflict (menu_id, code) do update
set name = excluded.name,
    sort = excluded.sort,
    enabled = true,
    updated_at = now();
