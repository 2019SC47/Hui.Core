-- ExtJS 小说评论治理菜单。页面对应 Hui.view.literature.Comment。
-- 目录与叶子的菜单权限是 literature.manage；隐藏/恢复接口仍是 literature.audit。
-- 同目录下的作品治理叶子见 119，sort 20 让作品治理排在评论治理之前。

with root_data(business_system_code, code, permission_code, name, route, component, icon, sort) as (
    values ('community', 'literature', 'literature.manage', '小说治理', 'literature', null, 'x-fa fa-book', 45)
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
    name, route, component, icon, sort, visible, enabled, created_at)
select md5('aster.seed.extjs.menu.' || code)::uuid, null, 'extjs', business_system_code, code, permission_code,
       name, route, component, icon, sort, true, true, now()
from root_data
on conflict (system_code, code) do update
set parent_id = null,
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

with parent as (
    select id from sys_menu where system_code = 'extjs' and code = 'literature'
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
    name, route, component, icon, sort, visible, enabled, created_at)
select md5('aster.seed.extjs.menu.literature.comment')::uuid, parent.id, 'extjs', 'community',
       'literature.comment', 'literature.manage', '评论治理', 'literature/comment', 'literature/Comment',
       'x-fa fa-comments', 20, true, true, now()
from parent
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
