-- 当前学期切换是跨学期状态更新，单独登记高风险权限；普通学期保存仍使用 school.academic.term。
with action_data(code, name, description) as (
    values ('school.academic.term.set-current', '设为当前学期', '将指定启用学期设为当前学期，并取消同校其他当前学期')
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
select role.id, 'school.academic.term.set-current', now()
from sys_role role
where role.code in ('SYSTEM_ADMIN', 'PLATFORM_OPS')
on conflict do nothing;

update sys_api_action
set permission_code = 'school.academic.term.set-current', updated_at = now()
where http_method = 'POST'
  and url like '/api/v1/admin/school/academic/terms/%/current';
