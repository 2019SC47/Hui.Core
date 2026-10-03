-- AdminWeb ERP 预算菜单资源（A4 收尾闭环）。
-- 页面 src/views/erp/budget/index.vue 与 api/erp-budget.ts 已由并行 AdminWeb Agent 落地
-- （见 agents交流/20261003/20261003-175709）；权限定义与角色授权已由 078 完成，此处只补 sys_menu 叶子。
-- 原 079 号已被 OA 行政资源菜单种子占用，故改用 080。

with menu_data(parent_code, business_system_code, code, permission_code, name, route, component, icon, sort) as (
    values
        ('erp.home', 'erp', 'erp.budget', 'erp.budget', '预算管理', 'erp/budget', 'erp/budget', 'iconfont icon-chakan', 45)
), resolved as (
    select d.*,
           md5('aster.menu.admin.' || d.code)::uuid as id,
           parent.id as parent_id
      from menu_data d
      join sys_menu parent
        on parent.system_code = 'admin'
       and parent.code = d.parent_code
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
    name, route, component, icon, sort, visible, enabled, created_at)
select id, parent_id, 'admin', business_system_code, code, permission_code,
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
