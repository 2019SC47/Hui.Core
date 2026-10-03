-- School 师生账号绑定统一使用 school.people.binding。
-- 065 / ExtJS / ApiAction 已使用该编码；066 曾为 AdminWeb 另建 school.people.account-binding。

insert into sys_role_permission(role_id, permission_code, created_at)
select role_id, 'school.people.binding', now()
from sys_role_permission
where permission_code = 'school.people.account-binding'
on conflict do nothing;

delete from sys_role_permission
where permission_code = 'school.people.account-binding';

update sys_api_action
set permission_code = 'school.people.binding',
    updated_at = now()
where permission_code = 'school.people.account-binding';

update sys_menu child
set parent_id = (
        select id from sys_menu
        where system_code = 'admin' and code = 'school.people.binding'
        limit 1
    ),
    updated_at = now()
where parent_id = (
        select id from sys_menu
        where system_code = 'admin' and code = 'school.people.account-binding'
        limit 1
    );

delete from sys_menu_button old_button
using sys_menu old_menu, sys_menu new_menu, sys_menu_button new_button
where old_menu.system_code = 'admin'
  and old_menu.code = 'school.people.account-binding'
  and new_menu.system_code = 'admin'
  and new_menu.code = 'school.people.binding'
  and old_button.menu_id = old_menu.id
  and new_button.menu_id = new_menu.id
  and new_button.code = old_button.code;

update sys_menu_button button
set menu_id = (
        select id from sys_menu
        where system_code = 'admin' and code = 'school.people.binding'
        limit 1
    ),
    updated_at = now()
where menu_id = (
        select id from sys_menu
        where system_code = 'admin' and code = 'school.people.account-binding'
        limit 1
    );

update sys_function_action action
set menu_id = (
        select id from sys_menu
        where system_code = 'admin' and code = 'school.people.binding'
        limit 1
    ),
    updated_at = now()
where menu_id = (
        select id from sys_menu
        where system_code = 'admin' and code = 'school.people.account-binding'
        limit 1
    );

update sys_menu
set parent_id = (
        select id from sys_menu
        where system_code = 'admin' and code = 'school.people'
        limit 1
    ),
    business_system_code = 'school',
    permission_code = 'school.people.binding',
    name = '师生账号绑定',
    route = 'school/account-bindings',
    component = 'school/account-bindings',
    icon = 'iconfont icon-cc-yes',
    sort = 30,
    visible = true,
    enabled = true,
    updated_at = now()
where system_code = 'admin'
  and code = 'school.people.binding';

delete from sys_menu
where system_code = 'admin'
  and code = 'school.people.account-binding';
