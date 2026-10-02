-- AdminWeb ERP 采购 / 库存 / 财务菜单与按钮权限。
-- 027 在 AdminWeb 页面未落地前整域停用了 erp.master.* / erp.purchase.* / erp.inventory；
-- 本文件随 AdminWeb A4 页面落地，按 admin 客户端重建采购、库存、财务三组菜单。
-- 高风险动作（确认收货 / 入库过账 / 调拨过账 / 付款申请提审取消 / 付款执行）的 sys_function_action
-- 已由 036 / 039 / 045 / 046 建好并绑定 extjs 菜单，此处不重复写 code，避免覆盖既有绑定。

-- 1. 三个分组菜单，挂在 erp.home 下。
with menu_data(business_system_code, code, name, route, icon, sort) as (
    values
        ('erp', 'erp.purchase', '采购管理', 'erp/purchase', 'iconfont icon-charuwenben', 20),
        ('erp', 'erp.stock', '库存管理', 'erp/stock', 'iconfont icon-shangcheng', 30),
        ('erp', 'erp.finance', '财务结算', 'erp/finance', 'iconfont icon-shizhong', 40)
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

-- 2. 采购、库存、财务叶子菜单，父子关系依赖上一步已落库的分组行。
with menu_data(parent_code, business_system_code, code, permission_code, name, route, component, icon, sort) as (
    values
        ('erp.purchase', 'erp', 'erp.purchase.request', 'erp.purchase.request', '采购请购', 'erp/purchase/request', 'erp/purchase/Request', 'iconfont icon-charuwenben', 10),
        ('erp.purchase', 'erp', 'erp.purchase.inquiry', 'erp.purchase.inquiry', '询价单', 'erp/purchase/inquiry', 'erp/purchase/Inquiry', 'iconfont icon-youjian', 20),
        ('erp.purchase', 'erp', 'erp.purchase.quotation', 'erp.purchase.quotation', '供应商报价', 'erp/purchase/quotation', 'erp/purchase/Quotation', 'iconfont icon-shoucangjia1', 30),
        ('erp.purchase', 'erp', 'erp.purchase.order', 'erp.purchase.order', '采购订单', 'erp/purchase/order', 'erp/purchase/Order', 'iconfont icon-renwu', 40),
        ('erp.stock', 'erp', 'erp.stock.goods-receipt', 'erp.stock.goods-receipt', '收货单', 'erp/goods-receipts', 'erp/goods-receipts', 'iconfont icon-jianqiewenjian', 10),
        ('erp.stock', 'erp', 'erp.stock.receipt', 'erp.stock.receipt', '入库单', 'erp/stock-receipts', 'erp/stock-receipts', 'iconfont icon-shangcheng', 20),
        ('erp.stock', 'erp', 'erp.stock.flow', 'erp.stock.flow', '库存流水', 'erp/inventory/flows', 'erp/inventory/flows', 'iconfont icon-qiehuan', 40),
        ('erp.stock', 'erp', 'erp.stock.transfer', 'erp.stock.transfer', '仓间调拨', 'erp/stock-transfers', 'erp/stock-transfers', 'iconfont icon-shuangjiantou1', 50),
        ('erp.finance', 'erp', 'erp.finance.payable', 'erp.finance', '应付余额', 'erp/payables', 'erp/payables', 'iconfont icon-chakan', 10),
        ('erp.finance', 'erp', 'erp.finance.payment-request', 'erp.finance', '付款申请', 'erp/payment-requests', 'erp/payment-requests', 'iconfont icon-charuwenben', 20),
        ('erp.finance', 'erp', 'erp.finance.payment', 'erp.finance', '付款记录', 'erp/payments', 'erp/payments', 'iconfont icon-cc-yes', 30)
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

-- 3. 026 建的 erp.inventory 是占位行，原地改造成库存余额叶子，复用行避免与 erp.stock.inventory 同路由冲突。
update sys_menu
   set parent_id = md5('aster.menu.admin.erp.stock')::uuid,
       permission_code = 'erp.stock.inventory',
       name = '库存余额',
       route = 'erp/inventory',
       component = 'erp/inventory',
       icon = 'iconfont icon-shoucangjia1',
       sort = 30,
       visible = true,
       enabled = true,
       updated_at = now()
 where system_code = 'admin'
   and code = 'erp.inventory';

-- 4. erp.home 已是纯目录节点，清掉指向不存在组件的 component，避免前端每次注册路由报错。
update sys_menu
   set component = null, updated_at = now()
 where system_code = 'admin'
   and code = 'erp.home';

-- 5. 按钮权限资源：sys_menu_button 按菜单维度隔离，不会覆盖 extjs 已有行。
with button_data(menu_code, code, name, sort) as (
    values
        ('erp.stock.goods-receipt', 'erp.stock.goods-receipt.confirm', '确认收货', 10),
        ('erp.stock.receipt', 'erp.stock.receipt.post', '入库过账', 10),
        ('erp.stock.transfer', 'erp.stock.transfer.post', '调拨过账', 10),
        ('erp.finance.payment-request', 'erp.finance.payment-request.submit', '提交审批', 10),
        ('erp.finance.payment-request', 'erp.finance.payment-request.cancel', '取消申请', 20),
        ('erp.finance.payment', 'erp.finance.payment.post', '付款执行', 10)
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

-- 6. 授权：SYSTEM_ADMIN 与 PLATFORM_OPS 是 AdminWeb 现有的两类后台角色。
with role_perm(role_code, permission_code) as (
    values
        ('SYSTEM_ADMIN', 'erp.purchase.request'),
        ('SYSTEM_ADMIN', 'erp.purchase.inquiry'),
        ('SYSTEM_ADMIN', 'erp.purchase.quotation'),
        ('SYSTEM_ADMIN', 'erp.purchase.order'),
        ('SYSTEM_ADMIN', 'erp.stock.goods-receipt'),
        ('SYSTEM_ADMIN', 'erp.stock.receipt'),
        ('SYSTEM_ADMIN', 'erp.stock.inventory'),
        ('SYSTEM_ADMIN', 'erp.stock.flow'),
        ('SYSTEM_ADMIN', 'erp.stock.transfer'),
        ('SYSTEM_ADMIN', 'erp.finance'),
        ('PLATFORM_OPS', 'erp.purchase.request'),
        ('PLATFORM_OPS', 'erp.purchase.inquiry'),
        ('PLATFORM_OPS', 'erp.purchase.quotation'),
        ('PLATFORM_OPS', 'erp.purchase.order'),
        ('PLATFORM_OPS', 'erp.stock.goods-receipt'),
        ('PLATFORM_OPS', 'erp.stock.receipt'),
        ('PLATFORM_OPS', 'erp.stock.inventory'),
        ('PLATFORM_OPS', 'erp.stock.flow'),
        ('PLATFORM_OPS', 'erp.stock.transfer'),
        ('PLATFORM_OPS', 'erp.finance')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, role_perm.permission_code, now()
  from role_perm
  join sys_role role on role.code = role_perm.role_code
on conflict do nothing;
