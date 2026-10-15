insert into sys_function_action(id,code,name,description,enabled,created_at)
values (md5('aster.action.system.user.export')::uuid,'system.user.export','导出用户','按查询条件及当前可见业务列导出用户',true,now())
on conflict(code) do update set name=excluded.name,description=excluded.description,enabled=true,updated_at=now();

insert into sys_role_permission(role_id,permission_code,created_at)
select id,'system.user.export',now() from sys_role where code='SYSTEM_ADMIN'
on conflict do nothing;

update sys_api_action set permission_code='system.user.export',updated_at=now()
where (http_method='POST' and url='/api/v1/admin/system/users/export')
   or (http_method='GET' and url='/api/v1/admin/system/users/export-schema');
