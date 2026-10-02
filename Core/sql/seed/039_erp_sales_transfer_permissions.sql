-- ERP 销售与仓间调拨 API 已落地但尚无客户端菜单时，先补运行时角色权限与高风险动作定义。
insert into sys_function_action(id, code, name, description, enabled, created_at)
values
    (md5('aster.action.erp.sales.delivery.post')::uuid,
     'erp.sales.delivery.post', '销售出库过账', '销售发货正式扣减库存并记录库存流水', true, now()),
    (md5('aster.action.erp.stock.transfer.post')::uuid,
     'erp.stock.transfer.post', '仓间调拨过账', '同事务扣减调出仓、增加调入仓并记录成对库存流水', true, now())
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

with role_perm(role_code, permission_code) as (
    values
        ('PLATFORM_OPS', 'erp.sales.order'),
        ('PLATFORM_OPS', 'erp.sales.delivery'),
        ('PLATFORM_OPS', 'erp.sales.delivery.post'),
        ('PLATFORM_OPS', 'erp.stock.transfer'),
        ('PLATFORM_OPS', 'erp.stock.transfer.post')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, role_perm.permission_code, now()
  from role_perm
  join sys_role role on role.code = role_perm.role_code
on conflict do nothing;

update sys_api_action
   set permission_code = 'erp.sales.order', updated_at = now()
 where url like '/api/v1/admin/erp/sales-orders%';
update sys_api_action
   set permission_code = 'erp.sales.delivery', updated_at = now()
 where url like '/api/v1/admin/erp/deliveries%';
update sys_api_action
   set permission_code = 'erp.sales.delivery.post', updated_at = now()
 where http_method = 'POST' and url like '/api/v1/admin/erp/deliveries%/post';
update sys_api_action
   set permission_code = 'erp.stock.transfer', updated_at = now()
 where url like '/api/v1/admin/erp/stock-transfers%';
update sys_api_action
   set permission_code = 'erp.stock.transfer.post', updated_at = now()
 where http_method = 'POST' and url like '/api/v1/admin/erp/stock-transfers%/post';
