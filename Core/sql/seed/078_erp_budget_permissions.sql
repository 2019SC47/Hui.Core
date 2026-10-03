-- ERP 预算运行时权限。AdminWeb 页面落地后再绑定菜单资源。
insert into sys_function_action(id, code, name, description, enabled, created_at)
values
    (md5('aster.action.erp.budget.publish')::uuid, 'erp.budget.publish', '发布预算', '发布并冻结预算版本', true, now()),
    (md5('aster.action.erp.budget.execute')::uuid, 'erp.budget.execute', '预算执行', '预算占用、执行与释放', true, now())
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

with role_perm(role_code, perm_code) as (
    values
        ('SYSTEM_ADMIN', 'erp.budget'),
        ('SYSTEM_ADMIN', 'erp.budget.publish'),
        ('SYSTEM_ADMIN', 'erp.budget.execute'),
        ('PLATFORM_OPS', 'erp.budget'),
        ('PLATFORM_OPS', 'erp.budget.execute')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, permission.perm_code, now()
  from role_perm permission
  join sys_role role on role.code = permission.role_code
on conflict do nothing;

update sys_api_action
   set permission_code = 'erp.budget', updated_at = now()
 where url like '/api/v1/admin/erp/budgets%'
    or url like '/api/v1/admin/erp/budget-lines%'
    or url like '/api/v1/admin/erp/budget-commitments%';

update sys_api_action
   set permission_code = 'erp.budget.publish', updated_at = now()
 where http_method = 'POST'
   and url like '/api/v1/admin/erp/budgets/%/publish';

update sys_api_action
   set permission_code = 'erp.budget.execute', updated_at = now()
 where http_method = 'POST'
   and (url like '/api/v1/admin/erp/budget-lines/%/reserve'
        or url like '/api/v1/admin/erp/budget-commitments/%/execute'
        or url like '/api/v1/admin/erp/budget-commitments/%/release');
