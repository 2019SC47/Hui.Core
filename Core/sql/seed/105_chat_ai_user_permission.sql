insert into sys_function_action(id,code,name,description,enabled,created_at)
values(md5('aster.action.system.user.ai.configure')::uuid,'system.user.ai.configure','配置AI角色','为指定账号配置本地模型与自动回复人设',true,now())
on conflict(code) do update set name=excluded.name,description=excluded.description,enabled=true,updated_at=now();

insert into sys_role_permission(role_id,permission_code,created_at)
select id,'system.user.ai.configure',now() from sys_role where code='SYSTEM_ADMIN'
on conflict do nothing;

update sys_api_action set permission_code='system.user.ai.configure',updated_at=now()
where url in ('/api/v1/admin/chat/ai-users/{userId:guid}','/api/v1/admin/chat/ai-models');
