-- 110_literature_permissions.sql: 小说连载平台治理权限

with actions(code, name, description) as (
    values
        ('literature.manage', '小说作品管理', '管理端查询小说作品与分卷章节'),
        ('literature.audit', '小说内容治理', '管理端下架或恢复违规小说作品与章节')
)
insert into sys_function_action(id, code, name, description, enabled, created_at)
select md5('aster.action.' || code)::uuid, code, name, description, true, now() from actions
on conflict(code) do update set name=excluded.name, description=excluded.description, enabled=true, updated_at=now();

insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, 'literature.manage', now()
  from sys_role role
 where role.code in ('SYSTEM_ADMIN', 'COMMUNITY_ADMIN', 'CONTENT_ADMIN')
on conflict do nothing;

insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, 'literature.audit', now()
  from sys_role role
 where role.code in ('SYSTEM_ADMIN', 'CONTENT_ADMIN')
on conflict do nothing;

update sys_api_action
   set permission_code = 'literature.manage', updated_at = now()
 where url like '/api/v1/admin/literature%';

update sys_api_action
   set permission_code = 'literature.audit', updated_at = now()
 where url like '/api/v1/admin/literature/%/status';
