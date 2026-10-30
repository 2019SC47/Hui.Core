-- Circle/Topic 计数对账治理权限。页面未落地前只登记角色/API 权限，不新增菜单。
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, permission.code, now()
  from sys_role role
  join (values ('content.circle'), ('content.topic')) as permission(code) on true
 where role.code in ('CONTENT_ADMIN', 'COMMUNITY_ADMIN')
on conflict do nothing;

update sys_api_action
   set permission_code = 'content.circle', updated_at = now()
 where url like '/api/v2/admin/circles%';

update sys_api_action
   set permission_code = 'content.topic', updated_at = now()
 where url like '/api/v2/admin/topics%';
