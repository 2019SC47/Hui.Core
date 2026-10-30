-- 菜单码保持业务名称；permission_code 对齐接口页权限。两端以 system_code 隔离 component。
with menu_data(system_code, code, permission_code, name, route, component, icon, sort) as (
    values
        ('admin', 'oa.official-document', 'oa.official-document', '公文管理', 'oa/official-documents', 'oa/official-documents', 'iconfont icon-bianji', 40),
        ('admin', 'oa.seal', 'oa.seal.manage', '印章管理', 'oa/seals', 'oa/seals', 'iconfont icon-shouquan', 50),
        ('admin', 'oa.supply', 'oa.supply.manage', '办公用品', 'oa/supplies', 'oa/supplies', 'iconfont icon-shuju', 60),
        ('admin', 'oa.certificate', 'oa.certificate.manage', '证照管理', 'oa/certificates', 'oa/certificates', 'iconfont icon-zhengshu', 70),
        ('admin', 'oa.asset', 'oa.asset.manage', '资产管理', 'oa/assets', 'oa/assets', 'iconfont icon-zichan', 80),
        ('admin', 'oa.vehicle', 'oa.vehicle.manage', '车辆与派车', 'oa/vehicles', 'oa/vehicles', 'iconfont icon-jiaohu', 90),
        ('admin', 'oa.visitor', 'oa.visitor.manage', '访客登记', 'oa/visitors', 'oa/visitors', 'iconfont icon-yonghu', 100),
        ('extjs', 'oa.official-document', 'oa.official-document', '公文管理', 'oa/official-documents', 'oa/OfficialDocuments', 'x-fa fa-file-alt', 50),
        ('extjs', 'oa.seal', 'oa.seal.manage', '印章台账', 'oa/seals', 'oa/Seals', 'x-fa fa-stamp', 60),
        ('extjs', 'oa.seal-request', 'oa.seal.manage', '用印执行', 'oa/seal-requests', 'oa/SealRequests', 'x-fa fa-file-signature', 70),
        ('extjs', 'oa.vehicle', 'oa.vehicle.manage', '车辆台账', 'oa/vehicles', 'oa/Vehicles', 'x-fa fa-car', 80),
        ('extjs', 'oa.vehicle-request', 'oa.vehicle.manage', '派车执行', 'oa/vehicle-requests', 'oa/VehicleRequests', 'x-fa fa-route', 90),
        ('extjs', 'oa.asset', 'oa.asset.manage', '资产台账', 'oa/assets', 'oa/Assets', 'x-fa fa-boxes', 100),
        ('extjs', 'oa.certificate', 'oa.certificate.manage', '证照台账', 'oa/certificates', 'oa/Certificates', 'x-fa fa-id-card', 110),
        ('extjs', 'oa.supply', 'oa.supply.manage', '办公用品台账', 'oa/supplies', 'oa/Supplies', 'x-fa fa-box-open', 120),
        ('extjs', 'oa.supply-request', 'oa.supply.manage', '领用发放', 'oa/supply-requests', 'oa/SupplyRequests', 'x-fa fa-dolly', 130),
        ('extjs', 'oa.visitor', 'oa.visitor.manage', '访客到访办理', 'oa/visitors', 'oa/Visitors', 'x-fa fa-user-check', 140)
)
insert into sys_menu(id, parent_id, system_code, business_system_code, code, permission_code,
                     name, route, component, icon, sort, visible, enabled, created_at)
select md5('aster.menu.' || data.system_code || '.' || data.code)::uuid,
       parent.id, data.system_code, 'oa', data.code, data.permission_code,
       data.name, data.route, data.component, data.icon, data.sort, true, true, now()
from menu_data data
join sys_menu parent on parent.system_code = data.system_code and parent.code = 'oa.admin'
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

-- 079 的短码授权迁到同一页面权限，不附带执行权限；原码保留用于旧配置回退。
with permission_map(old_code, permission_code) as (
    values
        ('oa.seal', 'oa.seal.manage'),
        ('oa.supply', 'oa.supply.manage'),
        ('oa.certificate', 'oa.certificate.manage'),
        ('oa.asset', 'oa.asset.manage'),
        ('oa.vehicle', 'oa.vehicle.manage'),
        ('oa.visitor', 'oa.visitor.manage')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select distinct permission.role_id, map.permission_code, now()
from sys_role_permission permission
join permission_map map on map.old_code = permission.permission_code
on conflict do nothing;

with button_data(system_code, menu_code, code, name, sort) as (
    values
        ('admin', 'oa.official-document', 'oa.official-document.issue', '签发公文', 10),
        ('admin', 'oa.official-document', 'oa.official-document.archive', '归档公文', 20),
        ('admin', 'oa.seal', 'oa.seal.execute', '登记用印', 10),
        ('admin', 'oa.supply', 'oa.supply.stock-in', '用品补库存', 10),
        ('admin', 'oa.supply', 'oa.supply.issue', '领用发放', 20),
        ('admin', 'oa.vehicle', 'oa.vehicle.dispatch', '车辆调度', 10),
        ('extjs', 'oa.official-document', 'oa.official-document.issue', '签发公文', 10),
        ('extjs', 'oa.official-document', 'oa.official-document.archive', '归档公文', 20),
        ('extjs', 'oa.seal-request', 'oa.seal.execute', '登记用印', 10),
        ('extjs', 'oa.supply', 'oa.supply.stock-in', '用品补库存', 10),
        ('extjs', 'oa.supply-request', 'oa.supply.issue', '领用发放', 10),
        ('extjs', 'oa.vehicle-request', 'oa.vehicle.dispatch', '车辆调度', 10)
)
insert into sys_menu_button(id, menu_id, code, name, sort, enabled, created_at)
select coalesce(current_button.id, md5('aster.button.' || data.system_code || '.' || data.menu_code || '.' || data.code)::uuid),
       menu.id, data.code, data.name, data.sort, true, now()
from button_data data
join sys_menu menu on menu.system_code = data.system_code and menu.code = data.menu_code
left join sys_menu_button current_button on current_button.menu_id = menu.id and current_button.code = data.code
on conflict (menu_id, code) do update
set name = excluded.name, sort = excluded.sort, enabled = true, updated_at = now();

with action_menu(code, menu_code) as (
    values
        ('oa.official-document.issue', 'oa.official-document'),
        ('oa.official-document.archive', 'oa.official-document'),
        ('oa.seal.execute', 'oa.seal-request'),
        ('oa.supply.stock-in', 'oa.supply'),
        ('oa.supply.issue', 'oa.supply-request'),
        ('oa.vehicle.dispatch', 'oa.vehicle-request')
)
update sys_function_action action
set menu_id = menu.id, updated_at = now()
from action_menu mapping
join sys_menu menu on menu.system_code = 'extjs' and menu.code = mapping.menu_code
where action.code = mapping.code and action.menu_id is null;

-- 只校正缺省/已知旧码，保留运营显式配置的其他 API 权限。
with api_map(prefix, old_code, permission_code) as (
    values
        ('/api/v1/admin/oa/official-documents', 'oa.official-document', 'oa.official-document'),
        ('/api/v1/admin/oa/seals', 'oa.seal', 'oa.seal.manage'),
        ('/api/v1/admin/oa/seal-requests', 'oa.seal', 'oa.seal.manage'),
        ('/api/v1/admin/oa/supplies', 'oa.supply', 'oa.supply.manage'),
        ('/api/v1/admin/oa/supply-requests', 'oa.supply', 'oa.supply.manage'),
        ('/api/v1/admin/oa/supply-flows', 'oa.supply', 'oa.supply.manage'),
        ('/api/v1/admin/oa/certificates', 'oa.certificate', 'oa.certificate.manage'),
        ('/api/v1/admin/oa/assets', 'oa.asset', 'oa.asset.manage'),
        ('/api/v1/admin/oa/vehicles', 'oa.vehicle', 'oa.vehicle.manage'),
        ('/api/v1/admin/oa/vehicle-requests', 'oa.vehicle', 'oa.vehicle.manage'),
        ('/api/v1/admin/oa/vehicle-dispatches', 'oa.vehicle', 'oa.vehicle.dispatch'),
        ('/api/v1/admin/oa/visitors', 'oa.visitor', 'oa.visitor.manage')
)
update sys_api_action action
set permission_code = case
        when action.http_method = 'POST' and action.url like '/api/v1/admin/oa/official-documents/%/issue' then 'oa.official-document.issue'
        when action.http_method = 'POST' and action.url like '/api/v1/admin/oa/official-documents/%/archive' then 'oa.official-document.archive'
        when action.http_method = 'POST' and action.url like '/api/v1/admin/oa/seal-requests/%/execute' then 'oa.seal.execute'
        when action.http_method = 'POST' and action.url like '/api/v1/admin/oa/supplies/%/receive' then 'oa.supply.stock-in'
        when action.http_method = 'POST' and action.url like '/api/v1/admin/oa/supply-requests/%/issue' then 'oa.supply.issue'
        when action.http_method = 'POST' and action.url like '/api/v1/admin/oa/vehicle-requests/%/dispatch' then 'oa.vehicle.dispatch'
        else mapping.permission_code end,
    updated_at = now()
from api_map mapping
where action.url like mapping.prefix || '%'
  and (action.permission_code is null or action.permission_code in ('', 'oa.manage', mapping.old_code, mapping.permission_code));
