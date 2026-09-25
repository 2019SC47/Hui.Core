-- ExtJS7 管理端最小菜单种子。
-- route 使用 ExtJS 自己的 `模块/页面` 约定，不与 AdminWeb 路由混用。

insert into sys_menu (id, parent_id, system_code, code, name, route, component, icon, sort, visible, enabled, created_at)
values
('0199a2d0-0000-7000-8000-000000000001', null, 'extjs', 'system', '系统管理', 'sys', null, 'x-fa fa-cog', 10, true, true, now()),
('0199a2d0-0000-7000-8000-000000000002', '0199a2d0-0000-7000-8000-000000000001', 'extjs', 'system.user', '用户管理', 'sys/user', 'sys/User', 'x-fa fa-user', 10, true, true, now()),
('0199a2d0-0000-7000-8000-000000000003', '0199a2d0-0000-7000-8000-000000000001', 'extjs', 'system.role', '角色管理', 'sys/role', 'sys/Role', 'x-fa fa-users', 20, true, true, now()),
('0199a2d0-0000-7000-8000-000000000004', '0199a2d0-0000-7000-8000-000000000001', 'extjs', 'system.menu', '菜单管理', 'sys/menu', 'dyn:SysMenu', 'x-fa fa-bars', 30, true, true, now()),
('0199a2d0-0000-7000-8000-000000000005', '0199a2d0-0000-7000-8000-000000000001', 'extjs', 'system.org', '组织管理', 'sys/org', 'sys/Org', 'x-fa fa-sitemap', 40, true, true, now()),
('0199a2d0-0000-7000-8000-000000000006', '0199a2d0-0000-7000-8000-000000000001', 'extjs', 'system.dict', '字典管理', 'sys/dict', 'sys/Dict', 'x-fa fa-book', 50, true, true, now()),
('0199a2d0-0000-7000-8000-000000000007', null, 'extjs', 'demo', '演示', 'demo', null, 'x-fa fa-flask', 90, true, true, now()),
('0199a2d0-0000-7000-8000-000000000008', '0199a2d0-0000-7000-8000-000000000007', 'extjs', 'demo.grid', 'Grid 示例', 'demo/grid', 'demo/Grid', 'x-fa fa-table', 10, true, true, now())
on conflict (system_code, code) do nothing;
