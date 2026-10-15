-- ExtJS 小说作品与章节治理菜单。页面对应 Hui.view.literature.Work。
-- 目录 literature 由 118 建立；此处只追加作品叶子，sort 10 排在评论治理(20)之前。
-- 菜单权限是 literature.manage；下架/恢复接口仍是 literature.audit。

with parent as (
    select id from sys_menu where system_code = 'extjs' and code = 'literature'
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
    name, route, component, icon, sort, visible, enabled, created_at)
select md5('aster.seed.extjs.menu.literature.work')::uuid, parent.id, 'extjs', 'community',
       'literature.work', 'literature.manage', '作品治理', 'literature/work', 'literature/Work',
       'x-fa fa-bookmark', 10, true, true, now()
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
