-- AI Platform governance permissions and AdminWeb menu.
with action_data(code, name, description) as (
    values
      ('ai.platform.manage', 'AI平台管理', '管理AI Provider、模型路由、Prompt与Assistant'),
      ('ai.platform.audit', 'AI用量审计', '查看AI Usage与Audit')
)
insert into sys_function_action(id, code, name, description, enabled, created_at)
select md5('aster.action.' || code)::uuid, code, name, description, true, now()
from action_data
on conflict (code) do update
set name=excluded.name, description=excluded.description, enabled=true, updated_at=now();

insert into sys_role_permission(role_id, permission_code, created_at)
select r.id, p.code, now()
from sys_role r
cross join (values ('ai.platform.manage'),('ai.platform.audit')) p(code)
where r.code in ('SYSTEM_ADMIN','PLATFORM_OPS','LOCAL_ADMIN')
on conflict do nothing;

update sys_api_action set permission_code='ai.platform.manage', updated_at=now()
where url like '/api/v2/admin/ai/providers%'
   or url like '/api/v2/admin/ai/models%'
   or url like '/api/v2/admin/ai/model-routes%'
   or url like '/api/v2/admin/ai/prompts%'
   or url like '/api/v2/admin/ai/assistants%';

update sys_api_action set permission_code='ai.platform.audit', updated_at=now()
where url like '/api/v2/admin/ai/usage%'
   or url like '/api/v2/admin/ai/audit%';

with parent as (
    select id from sys_menu where system_code='admin' and code='platform.home' limit 1
), menu_data(code, permission_code, name, route, component, icon, sort) as (
    values ('platform.ai', 'ai.platform.manage', 'AI平台', 'platform/ai', 'system/ai-platform', 'iconfont icon-shezhi', 80)
)
insert into sys_menu(id,parent_id,system_code,business_system_code,code,permission_code,name,route,component,icon,sort,visible,enabled,created_at)
select md5('aster.menu.admin.'||m.code)::uuid,p.id,'admin','platform',m.code,m.permission_code,m.name,m.route,m.component,m.icon,m.sort,true,true,now()
from menu_data m cross join parent p
on conflict (system_code,code) do update
set parent_id=excluded.parent_id, permission_code=excluded.permission_code, name=excluded.name,
    route=excluded.route, component=excluded.component, icon=excluded.icon, sort=excluded.sort,
    visible=true, enabled=true, updated_at=now();
