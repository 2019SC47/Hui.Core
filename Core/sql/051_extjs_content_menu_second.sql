-- ExtJS 内容治理第二批菜单。

insert into sys_menu (id, parent_id, system_code, code, name, route, component, icon, sort, visible, enabled, created_at)
values
('0199a2d0-0000-7000-8000-000000000015', '0199a2d0-0000-7000-8000-000000000010', 'extjs', 'content.blog-tag', '博客标签', 'content/blog-tag', 'content/BlogTag', 'x-fa fa-tags', 15, true, true, now()),
('0199a2d0-0000-7000-8000-000000000016', '0199a2d0-0000-7000-8000-000000000010', 'extjs', 'content.forum-board', '版块与版主', 'content/forum-board', 'content/ForumBoard', 'x-fa fa-layer-group', 25, true, true, now())
on conflict (system_code, code) do update set
    parent_id = excluded.parent_id,
    name = excluded.name,
    route = excluded.route,
    component = excluded.component,
    icon = excluded.icon,
    sort = excluded.sort,
    visible = excluded.visible,
    enabled = excluded.enabled;
