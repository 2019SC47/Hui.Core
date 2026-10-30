-- 页面已落地，复用商城管理权限，不新增动作或扩大授权。
insert into sys_menu(id, parent_id, system_code, business_system_code, code, permission_code,
                     name, route, component, icon, sort, visible, enabled, created_at)
select md5('aster.menu.admin.mall.logistics')::uuid, parent.id, 'admin', 'mall', 'mall.logistics', 'mall.manage',
       '物流与地区主数据', 'mall/logistics', 'mall/logistics', 'iconfont icon-fenzhi', 50, true, true, now()
from sys_menu parent
where parent.system_code = 'admin' and parent.code = 'mall.manage'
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
