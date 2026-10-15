insert into sys_function_action(id,code,name,description,enabled,created_at)
values
 (md5('aster.action.system.user.batch-enable')::uuid,'system.user.batch-enable','批量启用用户','一次事务启用所选用户',true,now()),
 (md5('aster.action.system.user.batch-delete')::uuid,'system.user.batch-delete','批量删除用户','保护本人和有效管理员，整批事务删除身份关联',true,now())
on conflict(code) do update set name=excluded.name,description=excluded.description,enabled=true,updated_at=now();

insert into sys_role_permission(role_id,permission_code,created_at)
select id,permission_code,now() from sys_role
cross join (values ('system.user.batch-enable'),('system.user.batch-delete')) permissions(permission_code)
where code='SYSTEM_ADMIN'
on conflict do nothing;

update sys_api_action set permission_code='system.user.batch-enable',updated_at=now()
where http_method='POST' and url='/api/v1/admin/system/users/batch-enable';
update sys_api_action set permission_code='system.user.batch-delete',updated_at=now()
where http_method='POST' and url='/api/v1/admin/system/users/batch-delete';
