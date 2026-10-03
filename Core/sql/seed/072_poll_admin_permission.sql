-- Poll 管理治理权限。页面未落地前只登记角色/API 权限，不新增菜单。
insert into sys_role_permission(role_id, permission_code, created_at)
select r.id, 'content.poll', now()
  from sys_role r
 where r.code in ('CONTENT_ADMIN', 'COMMUNITY_ADMIN')
on conflict do nothing;

update sys_api_action
   set permission_code = 'content.poll', updated_at = now()
 where url like '/api/v2/admin/polls%';
