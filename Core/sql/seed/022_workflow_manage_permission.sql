insert into sys_role_permission(role_id, permission_code, created_at)
select r.id, 'workflow.manage', now()
from sys_role r
where r.code in ('SYSTEM_ADMIN', 'PLATFORM_OPS')
on conflict do nothing;
