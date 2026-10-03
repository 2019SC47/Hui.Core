-- CloudDisk 全站治理权限。客户端页面未落地前只登记权限与 API，不创建可见菜单。
with action_data(code, name, description) as (
    values ('cloud-disk.manage', '网盘治理', '全站网盘文件、分享外链与用户配额管理')
)
insert into sys_function_action(id, code, name, description, enabled, created_at)
select md5('aster.action.' || code)::uuid, code, name, description, true, now()
from action_data
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, 'cloud-disk.manage', now()
from sys_role role
where role.code in ('SYSTEM_ADMIN', 'PLATFORM_OPS')
on conflict do nothing;

update sys_api_action
set permission_code = 'cloud-disk.manage', updated_at = now()
where url like '/api/v1/admin/cloud-disk%';
