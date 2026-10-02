-- ExtJS OA 行政管理与公告页面。普通公告 CRUD 复用现有 oa.manage，不拆动作权限。
with menu_data(parent_code, code, permission_code, name, route, component, icon, sort) as (
    values
        (null, 'oa.admin', 'oa.manage', '行政管理', 'oa', null, 'x-fa fa-building', 30),
        ('oa.admin', 'oa.notice', 'oa.manage', '公告管理', 'oa/notices', 'oa/Notices', 'x-fa fa-bullhorn', 10)
), resolved as (
    select d.*,
           md5('aster.menu.extjs.' || d.code)::uuid as id,
           case when d.parent_code is null then null else md5('aster.menu.extjs.' || d.parent_code)::uuid end as parent_id
      from menu_data d
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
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
    visible = true,
    enabled = true,
    updated_at = now();

update sys_api_action
   set permission_code = 'oa.manage', updated_at = now()
 where url like '/api/v1/admin/oa/notices%';
