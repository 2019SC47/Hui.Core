-- ERP 应付与付款申请运行时权限。客户端页面落地前不提前创建菜单。
insert into sys_function_action(id, code, name, description, enabled, created_at)
values
    (md5('aster.action.erp.finance.payment-request.submit')::uuid,
     'erp.finance.payment-request.submit', '提交付款申请', '提交付款申请并预占对应应付可申请余额', true, now()),
    (md5('aster.action.erp.finance.payment-request.cancel')::uuid,
     'erp.finance.payment-request.cancel', '取消付款申请', '取消付款申请并释放审批中的应付预占', true, now())
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

with role_perm(role_code, perm_code) as (
    values
    ('SYSTEM_ADMIN', 'erp.finance'),
    ('SYSTEM_ADMIN', 'erp.finance.payment-request.submit'),
    ('SYSTEM_ADMIN', 'erp.finance.payment-request.cancel'),
    ('PLATFORM_OPS', 'erp.finance'),
    ('PLATFORM_OPS', 'erp.finance.payment-request.submit'),
    ('PLATFORM_OPS', 'erp.finance.payment-request.cancel')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, permission.perm_code, now()
  from role_perm permission
  join sys_role role on role.code = permission.role_code
on conflict do nothing;

update sys_api_action
   set permission_code = 'erp.finance', updated_at = now()
 where url like '/api/v1/admin/erp/payables%'
    or url like '/api/v1/admin/erp/payment-requests%';

update sys_api_action
   set permission_code = 'erp.finance.payment-request.submit', updated_at = now()
 where http_method = 'POST'
   and url like '/api/v1/admin/erp/payment-requests/%/submit';

update sys_api_action
   set permission_code = 'erp.finance.payment-request.cancel', updated_at = now()
 where http_method = 'POST'
   and url like '/api/v1/admin/erp/payment-requests/%/cancel';
