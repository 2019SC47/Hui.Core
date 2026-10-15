-- 109_feedback_permissions.sql: 用户反馈与建议治理权限

with actions(code, name, description) as (
    values
        ('feedback.manage', '用户反馈管理', '管理端受理产品反馈、流转状态机、内部备注与公开回复')
)
insert into sys_function_action(id, code, name, description, enabled, created_at)
select md5('aster.action.' || code)::uuid, code, name, description, true, now() from actions
on conflict(code) do update set name=excluded.name, description=excluded.description, enabled=true, updated_at=now();

insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, 'feedback.manage', now()
  from sys_role role
 where role.code in ('SYSTEM_ADMIN', 'COMMUNITY_ADMIN', 'CONTENT_ADMIN')
on conflict do nothing;

update sys_api_action
   set permission_code = 'feedback.manage', updated_at = now()
 where url like '/api/v1/admin/feedback%';
