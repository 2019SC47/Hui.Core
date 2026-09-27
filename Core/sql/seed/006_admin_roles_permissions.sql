-- 管理端默认角色与权限。
-- 角色只按真实管理职责分组；ADMINISTRATOR 仍通过固定角色拥有全部权限。

insert into sys_fixed_role(id, code, name, description, created_at)
select md5('aster.fixed-role.layout-administrator')::uuid,
       'LAYOUT_ADMINISTRATOR', '布局管理员', '维护管理员布局、默认布局和列权限',
       timestamptz '2026-07-15 10:00:00+08'
where not exists (select 1 from sys_fixed_role where code = 'LAYOUT_ADMINISTRATOR');

insert into sys_role(id, code, name, description, enabled, created_at, updated_at)
values
(md5('aster.seed.role.system-admin')::uuid, 'SYSTEM_ADMIN', '系统管理', '用户、角色、组织、菜单、配置和系统安全管理。', true, now(), now()),
(md5('aster.seed.role.content-admin')::uuid, 'CONTENT_ADMIN', '内容运营', '博客、论坛、动态、视频、播客和举报治理。', true, now(), now()),
(md5('aster.seed.role.community-admin')::uuid, 'COMMUNITY_ADMIN', '社区管理', '社区关系、聊天和举报治理。', true, now(), now()),
(md5('aster.seed.role.member-admin')::uuid, 'MEMBER_ADMIN', '会员运营', '会员资料、等级和成长值管理。', true, now(), now()),
(md5('aster.seed.role.media-admin')::uuid, 'MEDIA_ADMIN', '媒体运营', '视频和播客内容管理。', true, now(), now()),
(md5('aster.seed.role.platform-ops')::uuid, 'PLATFORM_OPS', '平台运维', '任务调度、存储、日志和系统配置查看维护。', true, now(), now()),
(md5('aster.seed.role.layout-admin')::uuid, 'LAYOUT_ADMIN', '布局管理员', '管理 Grid 管理员方案、全局默认和列权限。', true, now(), now())
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = excluded.updated_at;

insert into sys_role_fixed_role(role_id, fixed_role_id, created_at)
select r.id, f.id, now()
  from sys_role r
  join sys_fixed_role f on f.code = 'LAYOUT_ADMINISTRATOR'
 where r.code = 'LAYOUT_ADMIN'
on conflict do nothing;

-- 菜单权限码本身就是权限码。接口权限使用相同编码，避免前后端维护两套名字。
with role_perm(role_code, perm_code) as (
    values
    ('SYSTEM_ADMIN','system.user'),
    ('SYSTEM_ADMIN','system.role'),
    ('SYSTEM_ADMIN','system.menu'),
    ('SYSTEM_ADMIN','system.org'),
    ('SYSTEM_ADMIN','system.dict'),
    ('SYSTEM_ADMIN','system.config'),
    ('SYSTEM_ADMIN','system.security'),
    ('SYSTEM_ADMIN','system.notification'),
    ('SYSTEM_ADMIN','system.api-action'),
    ('SYSTEM_ADMIN','system.layout'),

    ('CONTENT_ADMIN','content.blog'),
    ('CONTENT_ADMIN','content.blog-tag'),
    ('CONTENT_ADMIN','content.forum'),
    ('CONTENT_ADMIN','content.forum-board'),
    ('CONTENT_ADMIN','content.space'),
    ('CONTENT_ADMIN','content.video'),
    ('CONTENT_ADMIN','content.podcast'),
    ('CONTENT_ADMIN','system.report'),

    ('COMMUNITY_ADMIN','content.social'),
    ('COMMUNITY_ADMIN','content.chat'),
    ('COMMUNITY_ADMIN','content.forum'),
    ('COMMUNITY_ADMIN','content.forum-board'),
    ('COMMUNITY_ADMIN','system.report'),

    ('MEMBER_ADMIN','member.manage'),
    ('MEMBER_ADMIN','system.user'),

    ('MEDIA_ADMIN','content.video'),
    ('MEDIA_ADMIN','content.podcast'),

    ('PLATFORM_OPS','system.job'),
    ('PLATFORM_OPS','system.storage'),
    ('PLATFORM_OPS','system.config'),
    ('PLATFORM_OPS','system.security'),

    ('LAYOUT_ADMIN','system.layout')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select r.id, p.perm_code, now()
  from role_perm p
  join sys_role r on r.code = p.role_code
on conflict do nothing;

-- 补齐 ExtJS 当前已落地但原菜单脚本尚未覆盖的管理入口。
-- 058 起 business_system_code 已为必填；历史 seed 也要保持新库可直接执行。
insert into sys_menu(id, parent_id, system_code, business_system_code, code, permission_code, name, route, component, icon, sort, visible, enabled, created_at)
values
(md5('aster.seed.menu.content.chat')::uuid, '0199a2d0-0000-7000-8000-000000000010', 'extjs', 'community', 'content.chat', 'content.chat', '聊天治理', 'content/chat', 'content/Chat', 'x-fa fa-comment-dots', 45, true, true, now()),
(md5('aster.seed.menu.content.video')::uuid, '0199a2d0-0000-7000-8000-000000000010', 'extjs', 'community', 'content.video', 'content.video', '视频管理', 'content/video', 'content/Video', 'x-fa fa-video', 50, true, true, now()),
(md5('aster.seed.menu.content.podcast')::uuid, '0199a2d0-0000-7000-8000-000000000010', 'extjs', 'community', 'content.podcast', 'content.podcast', '播客管理', 'content/podcast', 'content/Podcast', 'x-fa fa-podcast', 60, true, true, now()),
(md5('aster.seed.menu.member.root')::uuid, null, 'extjs', 'community', 'member', 'member', '会员运营', 'member', null, 'x-fa fa-id-card', 30, true, true, now()),
(md5('aster.seed.menu.member.manage')::uuid, md5('aster.seed.menu.member.root')::uuid, 'extjs', 'community', 'member.manage', 'member.manage', '会员管理', 'member/manage', 'member/Manage', 'x-fa fa-crown', 10, true, true, now()),
(md5('aster.seed.menu.system.config')::uuid, '0199a2d0-0000-7000-8000-000000000001', 'extjs', 'platform', 'system.config', 'system.config', '系统配置', 'sys/config', 'sys/Config', 'x-fa fa-sliders-h', 60, true, true, now()),
(md5('aster.seed.menu.system.security')::uuid, '0199a2d0-0000-7000-8000-000000000001', 'extjs', 'platform', 'system.security', 'system.security', '安全与日志', 'sys/security', 'sys/Security', 'x-fa fa-shield-alt', 70, true, true, now()),
(md5('aster.seed.menu.system.notification')::uuid, '0199a2d0-0000-7000-8000-000000000001', 'extjs', 'platform', 'system.notification', 'system.notification', '系统通知', 'sys/notification', 'sys/Notification', 'x-fa fa-bell', 80, true, true, now()),
(md5('aster.seed.menu.system.job')::uuid, '0199a2d0-0000-7000-8000-000000000001', 'extjs', 'platform', 'system.job', 'system.job', '任务调度', 'sys/job', 'sys/Job', 'x-fa fa-clock', 90, true, true, now()),
(md5('aster.seed.menu.system.storage')::uuid, '0199a2d0-0000-7000-8000-000000000001', 'extjs', 'platform', 'system.storage', 'system.storage', '存储管理', 'sys/storage', 'sys/Storage', 'x-fa fa-hdd', 100, true, true, now())
on conflict (system_code, code) do update
set business_system_code = excluded.business_system_code,
    permission_code = excluded.permission_code,
    name = excluded.name,
    route = excluded.route,
    component = excluded.component,
    icon = excluded.icon,
    sort = excluded.sort,
    visible = excluded.visible,
    enabled = excluded.enabled;

-- 当前 API Action 可能已由 Host 启动同步生成；存在时直接补权限码。
update sys_api_action set permission_code = 'content.blog', updated_at = now() where url like '/api/v1/admin/blog%';
update sys_api_action set permission_code = 'content.forum', updated_at = now() where url like '/api/v1/admin/forum%';
update sys_api_action set permission_code = 'content.space', updated_at = now() where url like '/api/v1/admin/space%';
update sys_api_action set permission_code = 'content.social', updated_at = now() where url like '/api/v1/admin/social%';
update sys_api_action set permission_code = 'content.chat', updated_at = now() where url like '/api/v1/admin/chat%';
update sys_api_action set permission_code = 'content.video', updated_at = now() where url like '/api/v1/admin/video%';
update sys_api_action set permission_code = 'content.podcast', updated_at = now() where url like '/api/v1/admin/podcast%';
update sys_api_action set permission_code = 'content.game', updated_at = now() where url like '/api/v1/admin/games%';
update sys_api_action set permission_code = 'member.manage', updated_at = now() where url like '/api/v1/admin/members%';
update sys_api_action set permission_code = 'mall.manage', updated_at = now() where url like '/api/v1/admin/mall%';
update sys_api_action set permission_code = 'system.job', updated_at = now() where url like '/api/v1/admin/jobs%';
update sys_api_action set permission_code = 'system.storage', updated_at = now() where url like '/api/v1/admin/storage%';
update sys_api_action set permission_code = 'system.user', updated_at = now() where url like '/api/v1/admin/system/users%';
update sys_api_action set permission_code = 'system.role', updated_at = now() where url like '/api/v1/admin/system/roles%';
update sys_api_action set permission_code = 'system.menu', updated_at = now() where url like '/api/v1/admin/system/menus%';
update sys_api_action set permission_code = 'system.api-action', updated_at = now() where url like '/api/v1/admin/system/api-actions%';
update sys_api_action set permission_code = 'system.org', updated_at = now() where url like '/api/v1/admin/system/orgs%' or url like '/api/v1/admin/system/departments%' or url like '/api/v1/admin/system/employees%';
update sys_api_action set permission_code = 'system.dict', updated_at = now() where url like '/api/v1/admin/system/dicts%' or url like '/api/v1/admin/system/i18n%';
update sys_api_action set permission_code = 'system.config', updated_at = now() where url like '/api/v1/admin/system/configs%';
update sys_api_action set permission_code = 'system.security', updated_at = now() where url like '/api/v1/admin/system/blacklist%' or url like '/api/v1/admin/system/login-logs%' or url like '/api/v1/admin/system/operation-logs%';
update sys_api_action set permission_code = 'system.notification', updated_at = now() where url like '/api/v1/admin/system/notifications%';
update sys_api_action set permission_code = 'system.report', updated_at = now() where url like '/api/v1/admin/system/reports%';
update sys_api_action set permission_code = 'system.layout', updated_at = now() where url like '/api/v1/admin/system/grid-layouts%';

