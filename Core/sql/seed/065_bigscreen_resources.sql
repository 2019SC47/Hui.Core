-- BigScreen 首批只读 Screen 与 Dashboard 权限。
with menu_data(business_system_code, code, permission_code, name, route, component, icon, sort) as (
    values
        ('erp', 'erp.dashboard.executive', 'erp.dashboard.view', '经营总览', '/executive', 'screens/executive', 'iconfont icon-shuju', 10),
        ('erp', 'erp.dashboard.supply-chain', 'erp.dashboard.supply-chain.view', '供应链驾驶舱', '/supply-chain', 'screens/supply-chain', 'iconfont icon-zu', 20),
        ('mes', 'mes.dashboard.production', 'mes.dashboard.view', '生产驾驶舱', '/production', 'screens/production', 'iconfont icon-renwu', 10)
)
insert into sys_menu(id, parent_id, system_code, business_system_code, code, permission_code, name, route, component, icon, sort, visible, enabled, created_at)
select md5('aster.menu.bigscreen.' || item.code)::uuid,
       null,
       'bigscreen',
       item.business_system_code,
       item.code,
       item.permission_code,
       item.name,
       item.route,
       item.component,
       item.icon,
       item.sort,
       true,
       true,
       now()
  from menu_data item
on conflict (system_code, code) do update
set business_system_code = excluded.business_system_code,
    permission_code = excluded.permission_code,
    name = excluded.name,
    route = excluded.route,
    component = excluded.component,
    icon = excluded.icon,
    sort = excluded.sort,
    visible = true,
    enabled = true,
    updated_at = now();

insert into sys_function_action(id, menu_id, code, name, description, enabled, created_at)
values (
    md5('aster.action.erp.dashboard.finance.view')::uuid,
    md5('aster.menu.bigscreen.erp.dashboard.executive')::uuid,
    'erp.dashboard.finance.view',
    '查看财务大屏指标',
    '允许经营与供应链大屏返回应付和付款金额摘要。',
    true,
    now()
)
on conflict (code) do update
set menu_id = excluded.menu_id,
    name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

with role_perm(role_code, perm_code) as (
    values
        ('SYSTEM_ADMIN', 'erp.dashboard.view'),
        ('SYSTEM_ADMIN', 'erp.dashboard.finance.view'),
        ('SYSTEM_ADMIN', 'erp.dashboard.supply-chain.view'),
        ('SYSTEM_ADMIN', 'mes.dashboard.view'),
        ('PLATFORM_OPS', 'erp.dashboard.view'),
        ('PLATFORM_OPS', 'erp.dashboard.finance.view'),
        ('PLATFORM_OPS', 'erp.dashboard.supply-chain.view'),
        ('PLATFORM_OPS', 'mes.dashboard.view')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, item.perm_code, now()
  from role_perm item
  join sys_role role on role.code = item.role_code
on conflict do nothing;
