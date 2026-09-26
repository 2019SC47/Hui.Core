-- ExtJS 内容治理与举报治理菜单种子。

insert into sys_menu (id, parent_id, system_code, code, name, route, component, icon, sort, visible, enabled, created_at)
values
('0199a2d0-0000-7000-8000-000000000009', '0199a2d0-0000-7000-8000-000000000001', 'extjs', 'system.report', '举报治理', 'sys/report', 'sys/Report', 'x-fa fa-flag', 150, true, true, now()),
('0199a2d0-0000-7000-8000-000000000010', null, 'extjs', 'content', '内容治理', 'content', null, 'x-fa fa-newspaper', 20, true, true, now()),
('0199a2d0-0000-7000-8000-000000000011', '0199a2d0-0000-7000-8000-000000000010', 'extjs', 'content.blog', '博客文章', 'content/blog', 'content/Blog', 'x-fa fa-pen-nib', 10, true, true, now()),
('0199a2d0-0000-7000-8000-000000000012', '0199a2d0-0000-7000-8000-000000000010', 'extjs', 'content.forum', '论坛主题', 'content/forum', 'content/Forum', 'x-fa fa-comments', 20, true, true, now()),
('0199a2d0-0000-7000-8000-000000000013', '0199a2d0-0000-7000-8000-000000000010', 'extjs', 'content.space', '社区动态', 'content/space', 'content/Space', 'x-fa fa-feather', 30, true, true, now()),
('0199a2d0-0000-7000-8000-000000000014', '0199a2d0-0000-7000-8000-000000000010', 'extjs', 'content.social', '好友关系', 'content/social', 'content/Social', 'x-fa fa-user-friends', 40, true, true, now())
on conflict (system_code, code) do update set
    parent_id = excluded.parent_id,
    name = excluded.name,
    route = excluded.route,
    component = excluded.component,
    icon = excluded.icon,
    sort = excluded.sort,
    visible = excluded.visible,
    enabled = excluded.enabled;
