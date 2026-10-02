-- OA 公文与 ERP 合同运行时权限。前端页面未落地前不提前创建菜单。
insert into sys_function_action(id, code, name, description, enabled, created_at)
values
    (md5('aster.action.oa.official-document.issue')::uuid,
     'oa.official-document.issue', '公文签发', '冻结指定公文版次并写入正式公文号', true, now()),
    (md5('aster.action.oa.official-document.archive')::uuid,
     'oa.official-document.archive', '公文归档', '归档已签发公文并冻结归档事实', true, now()),
    (md5('aster.action.erp.contract.sign')::uuid,
     'erp.contract.sign', '合同签署', '冻结指定合同版本并记录签署事实', true, now())
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

with role_perm(role_code, perm_code) as (
    values
    ('SYSTEM_ADMIN', 'oa.official-document'),
    ('SYSTEM_ADMIN', 'oa.official-document.issue'),
    ('SYSTEM_ADMIN', 'oa.official-document.archive'),
    ('SYSTEM_ADMIN', 'erp.contract'),
    ('SYSTEM_ADMIN', 'erp.contract.sign'),
    ('PLATFORM_OPS', 'oa.official-document'),
    ('PLATFORM_OPS', 'oa.official-document.issue'),
    ('PLATFORM_OPS', 'oa.official-document.archive'),
    ('PLATFORM_OPS', 'erp.contract'),
    ('PLATFORM_OPS', 'erp.contract.sign')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, permission.perm_code, now()
  from role_perm permission
  join sys_role role on role.code = permission.role_code
on conflict do nothing;

update sys_api_action
   set permission_code = 'oa.official-document', updated_at = now()
 where url like '/api/v1/admin/oa/official-documents%';
update sys_api_action
   set permission_code = 'oa.official-document.issue', updated_at = now()
 where url like '/api/v1/admin/oa/official-documents/%/issue';
update sys_api_action
   set permission_code = 'oa.official-document.archive', updated_at = now()
 where url like '/api/v1/admin/oa/official-documents/%/archive';

update sys_api_action
   set permission_code = 'erp.contract', updated_at = now()
 where url like '/api/v1/admin/erp/contracts%';
update sys_api_action
   set permission_code = 'erp.contract.sign', updated_at = now()
 where url like '/api/v1/admin/erp/contracts/%/sign';
