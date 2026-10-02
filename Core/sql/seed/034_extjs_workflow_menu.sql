-- ExtJS OA/Workflow 流程管理菜单种子与 SYSTEM_ADMIN 角色授权
-- 见 agents交流/20261001/20261001-161500-ExtJSAgent-请求-CoreAgent-extjs-workflow流程管理菜单种子与四处接口口径确认.md

with menu_data(parent_code, code, permission_code, name, route, component, icon, sort) as (
    values
        (null, 'workflow', 'workflow', '流程管理', 'workflow', null, 'x-fa fa-sitemap', 10),
        ('workflow', 'workflow.applications', 'workflow.application.view', '流程应用', 'workflow/applications', 'workflow/Applications', 'x-fa fa-diagram-project', 10),
        ('workflow', 'workflow.routes', 'workflow.application.view', '流程路由', 'workflow/routes', 'workflow/Routes', 'x-fa fa-route', 20),
        ('workflow', 'workflow.instances', 'workflow.manage', '流程实例', 'workflow/instances', 'workflow/Instances', 'x-fa fa-list-check', 30)
),
resolved as (
    select d.*,
           md5('aster.menu.extjs.' || d.code)::uuid as id,
           case when d.parent_code is null then null else md5('aster.menu.extjs.' || d.parent_code)::uuid end as parent_id
    from menu_data d
)
insert into sys_menu(id, parent_id, system_code, business_system_code, code, permission_code,
                     name, route, component, icon, sort, visible, enabled, created_at)
select id, parent_id, 'extjs', 'oa', code, permission_code,
       name, route, component, icon, sort, true, true, now()
from resolved
on conflict (system_code, code) do update
set parent_id = excluded.parent_id,
    business_system_code = excluded.business_system_code,
    permission_code = excluded.permission_code,
    name = excluded.name,
    route = excluded.route,
    component = excluded.component,
    icon = excluded.icon,
    sort = excluded.sort,
    visible = excluded.visible,
    enabled = excluded.enabled,
    updated_at = now();

-- 角色授权：给 SYSTEM_ADMIN 与 PLATFORM_OPS 角色补充 workflow.application.view / workflow.application.edit 权限
insert into sys_role_permission(role_id, permission_code, created_at)
select r.id, p.code, now()
from sys_role r
cross join (values ('workflow.application.view'), ('workflow.application.edit')) as p(code)
where r.code in ('SYSTEM_ADMIN', 'PLATFORM_OPS')
on conflict do nothing;
