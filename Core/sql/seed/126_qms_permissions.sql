insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, 'qms.inspection.manage', now()
  from sys_role role
 where role.code = 'SYSTEM_ADMIN'
on conflict do nothing;

update sys_api_action
   set permission_code = 'qms.inspection.manage', updated_at = now()
 where url like '/api/v1/admin/qms/inspection-items%'
    or url like '/api/v1/admin/qms/inspection-plans%';
