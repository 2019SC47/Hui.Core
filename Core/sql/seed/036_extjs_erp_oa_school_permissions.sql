-- ERP 库存、OA 会议、School 学籍异动的 ExtJS 页面与高风险动作权限。
with menu_data(parent_code, business_system_code, code, permission_code, name, route, component, icon, sort) as (
    values
        ('erp.home', 'erp', 'erp.stock', 'erp.stock', '库存管理', 'erp/stock', null, 'x-fa fa-boxes-stacked', 140),
        ('erp.stock', 'erp', 'erp.stock.goods-receipt', 'erp.stock.goods-receipt', '收货单', 'erp/goods-receipts', 'erp/stock/GoodsReceipts', 'x-fa fa-truck-ramp-box', 10),
        ('erp.stock', 'erp', 'erp.stock.receipt', 'erp.stock.receipt', '入库单', 'erp/stock-receipts', 'erp/stock/StockReceipts', 'x-fa fa-warehouse', 20),
        ('erp.stock', 'erp', 'erp.stock.inventory', 'erp.stock.inventory', '库存余额', 'erp/inventory', 'erp/stock/Inventory', 'x-fa fa-cubes', 30),
        ('erp.stock', 'erp', 'erp.stock.flow', 'erp.stock.flow', '库存流水', 'erp/inventory/flows', 'erp/stock/InventoryFlows', 'x-fa fa-arrow-right-arrow-left', 40),
        (null, 'oa', 'oa.meetings', 'oa.manage', '会议管理', 'oa/meetings', null, 'x-fa fa-users-rectangle', 40),
        ('oa.meetings', 'oa', 'oa.meeting.view', 'oa.manage', '会议查询', 'oa/meetings', 'oa/Meetings', 'x-fa fa-calendar-check', 10),
        ('school.student', 'school', 'school.student.academic-change', 'school.student.academic-change', '学籍异动', 'school/student/academic-changes', 'school/AcademicChange', 'x-fa fa-sync-alt', 30)
), resolved as (
    select d.*,
           md5('aster.menu.extjs.' || d.code)::uuid as id,
           case when d.parent_code is null then null else md5('aster.menu.extjs.' || d.parent_code)::uuid end as parent_id
      from menu_data d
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

-- 026 曾整域停用 School；只恢复本批学籍异动所需父目录，不提前放开其他 School 页面。
update sys_menu
   set visible = true, enabled = true, updated_at = now()
 where system_code = 'extjs'
   and code = 'school.student';

with action_data(code, name, description, menu_code) as (
    values
        ('erp.stock.goods-receipt.confirm', '确认收货', '确认采购到货并累计采购订单合格收货量', 'erp.stock.goods-receipt'),
        ('erp.stock.receipt.post', '入库过账', '正式增加库存现存量并记录库存流水', 'erp.stock.receipt'),
        ('oa.meeting.cancel', '取消会议', '管理端取消已排期会议并通知参会人员', 'oa.meeting.view'),
        ('school.student.academic-change.review', '审核学籍异动', '审核休学、复学、退学与转班转专业申请', 'school.student.academic-change')
)
insert into sys_function_action(id, menu_id, code, name, description, enabled, created_at)
select md5('aster.action.' || action.code)::uuid, menu.id, action.code, action.name, action.description, true, now()
  from action_data action
  join sys_menu menu on menu.system_code = 'extjs' and menu.code =
       case when action.code = 'oa.meeting.cancel' and exists (
           select 1 from sys_menu canonical where canonical.system_code = 'extjs' and canonical.code = 'oa.meeting')
       then 'oa.meeting' else action.menu_code end
on conflict (code) do update
set menu_id = excluded.menu_id,
    name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

with button_data(code, name, menu_code, sort) as (
    values
        ('erp.stock.goods-receipt.confirm', '确认收货', 'erp.stock.goods-receipt', 10),
        ('erp.stock.receipt.post', '入库过账', 'erp.stock.receipt', 10),
        ('oa.meeting.cancel', '取消会议', 'oa.meeting.view', 10),
        ('school.student.academic-change.review', '审核', 'school.student.academic-change', 10)
)
insert into sys_menu_button(id, menu_id, code, name, sort, enabled, created_at)
select coalesce(current_button.id, md5('aster.button.extjs.' || button.code)::uuid),
       menu.id, button.code, button.name, button.sort, true, now()
  from button_data button
  join sys_menu menu on menu.system_code = 'extjs' and menu.code = button.menu_code
  left join sys_menu_button current_button on current_button.menu_id = menu.id and current_button.code = button.code
 where not (button.code = 'oa.meeting.cancel' and exists (
     select 1 from sys_menu canonical where canonical.system_code = 'extjs' and canonical.code = 'oa.meeting'))
on conflict (menu_id, code) do update
set name = excluded.name,
    sort = excluded.sort,
    enabled = true,
    updated_at = now();

-- 正式菜单已存在时，重放旧种子不得重新启用过渡入口；按钮迁移由055处理。
update sys_menu set visible = false, enabled = false, updated_at = now()
 where system_code = 'extjs' and code in ('oa.meetings', 'oa.meeting.view')
   and exists (select 1 from sys_menu canonical where canonical.system_code = 'extjs' and canonical.code = 'oa.meeting');

with role_perm(role_code, permission_code) as (
    values
        ('PLATFORM_OPS', 'erp.stock.goods-receipt'),
        ('PLATFORM_OPS', 'erp.stock.goods-receipt.confirm'),
        ('PLATFORM_OPS', 'erp.stock.receipt'),
        ('PLATFORM_OPS', 'erp.stock.receipt.post'),
        ('PLATFORM_OPS', 'erp.stock.inventory'),
        ('PLATFORM_OPS', 'erp.stock.flow'),
        ('PLATFORM_OPS', 'oa.meeting.cancel'),
        ('SYSTEM_ADMIN', 'school.student.academic-change'),
        ('SYSTEM_ADMIN', 'school.student.academic-change.review')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, role_perm.permission_code, now()
  from role_perm
  join sys_role role on role.code = role_perm.role_code
on conflict do nothing;

update sys_api_action
   set permission_code = 'erp.stock.goods-receipt', updated_at = now()
 where url like '/api/v1/admin/erp/goods-receipts%';
update sys_api_action
   set permission_code = 'erp.stock.goods-receipt.confirm', updated_at = now()
 where http_method = 'POST' and url like '/api/v1/admin/erp/goods-receipts%/confirm';
update sys_api_action
   set permission_code = 'erp.stock.receipt', updated_at = now()
 where url like '/api/v1/admin/erp/stock-receipts%';
update sys_api_action
   set permission_code = 'erp.stock.receipt.post', updated_at = now()
 where http_method = 'POST' and url like '/api/v1/admin/erp/stock-receipts%/post';
update sys_api_action
   set permission_code = 'erp.stock.inventory', updated_at = now()
 where url like '/api/v1/admin/erp/inventory%';
update sys_api_action
   set permission_code = 'erp.stock.flow', updated_at = now()
 where url like '/api/v1/admin/erp/inventory/flows%';
update sys_api_action
   set permission_code = 'oa.manage', updated_at = now()
 where url like '/api/v1/admin/oa/meetings%';
update sys_api_action
   set permission_code = 'oa.meeting.cancel', updated_at = now()
 where http_method = 'POST' and url like '/api/v1/admin/oa/meetings%/cancel';
update sys_api_action
   set permission_code = 'school.student.academic-change', updated_at = now()
 where url like '/api/v1/admin/school/student/academic-changes%';
update sys_api_action
   set permission_code = 'school.student.academic-change.review', updated_at = now()
 where http_method = 'POST' and url like '/api/v1/admin/school/student/academic-changes%/review';
