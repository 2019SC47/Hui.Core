-- ERP 实际付款运行时权限。普通查询复用 erp.finance，正式付款拆高风险动作。
insert into sys_function_action(id, code, name, description, enabled, created_at)
values
    (md5('aster.action.erp.finance.payment.post')::uuid,
     'erp.finance.payment.post', '付款执行', '登记实际付款并同事务更新应付已付金额和付款申请执行状态', true, now())
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

with role_perm(role_code, perm_code) as (
    values
    ('SYSTEM_ADMIN', 'erp.finance.payment.post'),
    ('PLATFORM_OPS', 'erp.finance.payment.post')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, permission.perm_code, now()
  from role_perm permission
  join sys_role role on role.code = permission.role_code
on conflict do nothing;

update sys_api_action
   set permission_code = 'erp.finance', updated_at = now()
 where url like '/api/v1/admin/erp/payments%';

update sys_api_action
   set permission_code = 'erp.finance.payment.post', updated_at = now()
 where http_method = 'POST'
   and url = '/api/v1/admin/erp/payments';
