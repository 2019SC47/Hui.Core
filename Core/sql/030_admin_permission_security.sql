insert into sys_fixed_role (id, code, name, description, created_at)
select '4aa251ab-86fb-4d50-9bb7-b4371f38b001',
       'ADMINISTRATOR',
       '系统管理员',
       '拥有管理端全部接口权限的固定角色',
       now()
where not exists (select 1 from sys_fixed_role where code = 'ADMINISTRATOR');

insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '4aa251ab-86fb-4d50-9bb7-b4371f38b002', 'security.auth.login_per_minute', '15', 'security.auth', '公开登录每 IP 每分钟最大请求数', false, true, now()
where not exists (select 1 from sys_config where config_key = 'security.auth.login_per_minute');

insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '4aa251ab-86fb-4d50-9bb7-b4371f38b003', 'security.auth.register_per_minute', '5', 'security.auth', '注册每 IP 每分钟最大请求数', false, true, now()
where not exists (select 1 from sys_config where config_key = 'security.auth.register_per_minute');

insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '4aa251ab-86fb-4d50-9bb7-b4371f38b004', 'security.auth.refresh_per_minute', '60', 'security.auth', '刷新 Token 每 IP 每分钟最大请求数', false, true, now()
where not exists (select 1 from sys_config where config_key = 'security.auth.refresh_per_minute');

insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '4aa251ab-86fb-4d50-9bb7-b4371f38b005', 'security.auth.internal_per_minute', '15', 'security.auth', '内部登录每 IP 每分钟最大请求数', false, true, now()
where not exists (select 1 from sys_config where config_key = 'security.auth.internal_per_minute');

update sys_api_action api
set permission_code = button.code,
    updated_at = now()
from sys_menu_button button
where button.api_action_id = api.id
  and button.enabled
  and api.permission_code is null;

update sys_api_action api
set permission_code = action.code,
    updated_at = now()
from sys_function_action action
where action.api_action_id = api.id
  and action.enabled
  and api.permission_code is null;

update sys_menu
set component = 'dyn:SysMenu', updated_at = now()
where system_code = 'extjs' and code = 'system.menu' and component is distinct from 'dyn:SysMenu';
