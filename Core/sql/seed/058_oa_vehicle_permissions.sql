-- OA 车辆管理与调度权限。申请人侧仍由登录用户身份和本人数据范围控制。
insert into sys_function_action(id, code, name, description, enabled, created_at)
values
    (md5('aster.action.oa.vehicle.dispatch')::uuid,
     'oa.vehicle.dispatch', '车辆调度', '对审批通过的用车申请执行派车、出车与归车', true, now())
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

with role_perm(role_code, perm_code) as (
    values
    ('SYSTEM_ADMIN', 'oa.vehicle.manage'),
    ('SYSTEM_ADMIN', 'oa.vehicle.dispatch'),
    ('PLATFORM_OPS', 'oa.vehicle.manage'),
    ('PLATFORM_OPS', 'oa.vehicle.dispatch')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, permission.perm_code, now()
  from role_perm permission
  join sys_role role on role.code = permission.role_code
on conflict do nothing;

update sys_api_action
   set permission_code = 'oa.vehicle.manage', updated_at = now()
 where url like '/api/v1/admin/oa/vehicles%'
    or url like '/api/v1/admin/oa/vehicle-requests%';

update sys_api_action
   set permission_code = 'oa.vehicle.dispatch', updated_at = now()
 where (http_method = 'POST' and url like '/api/v1/admin/oa/vehicle-requests/%/dispatch')
    or url like '/api/v1/admin/oa/vehicle-dispatches%';
