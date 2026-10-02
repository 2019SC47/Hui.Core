-- ExtJS 当前已实现页面的正式资源种子。
-- 只维护真实页面、页面级权限与 API 权限映射；普通 CRUD 不拆按钮权限。

-- 一级目录。保留已有菜单 ID，避免老库父子关系失效。
with root_data(business_system_code, code, permission_code, name, route, component, icon, sort) as (
    values
        ('platform',  'system',  'system',  '系统管理', 'sys',     null, 'x-fa fa-cog',       10),
        ('community', 'content', 'content', '内容治理', 'content', null, 'x-fa fa-newspaper', 20),
        ('community', 'video',   'video',   '视频治理', 'video',   null, 'x-fa fa-video',     30),
        ('community', 'podcast', 'podcast', '播客治理', 'podcast', null, 'x-fa fa-podcast',   40),
        ('community', 'member',  'member',  '会员运营', 'member',  null, 'x-fa fa-id-card',   50)
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
    name, route, component, icon, sort, visible, enabled, created_at)
select md5('aster.seed.extjs.menu.' || code)::uuid, null, 'extjs', business_system_code, code, permission_code,
       name, route, component, icon, sort, true, true, now()
from root_data
on conflict (system_code, code) do update
set parent_id = null,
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

-- 当前 ExtJS 已有编译页 / 动态页。
with menu_data(
    business_system_code, parent_code, code, permission_code,
    name, route, component, icon, sort
) as (
    values
        ('platform', 'system', 'system.user',          'system.user',          '用户管理',   'sys/user',          'sys/User',          'x-fa fa-user',          10),
        ('platform', 'system', 'system.role',          'system.role',          '角色管理',   'sys/role',          'sys/Role',          'x-fa fa-users',         20),
        ('platform', 'system', 'system.menu',          'system.menu',          '菜单管理',   'sys/menu',          'dyn:SysMenu',       'x-fa fa-bars',          30),
        ('platform', 'system', 'system.org',           'system.org',           '组织管理',   'sys/org',           'sys/Org',           'x-fa fa-sitemap',       40),
        ('platform', 'system', 'system.department',    'system.department',    '部门管理',   'sys/department',    'sys/Department',    'x-fa fa-sitemap',       50),
        ('platform', 'system', 'system.employee',      'system.employee',      '员工管理',   'sys/employee',      'sys/Employee',      'x-fa fa-id-badge',      60),
        ('platform', 'system', 'system.dict',          'system.dict',          '字典管理',   'sys/dict',          'sys/Dict',          'x-fa fa-book',          70),
        ('platform', 'system', 'system.i18n',          'system.i18n',          '多语言资源', 'sys/i18n',          'sys/I18n',          'x-fa fa-language',      80),
        ('platform', 'system', 'system.config',        'system.config',        '系统配置',   'sys/config',        'sys/Config',        'x-fa fa-sliders-h',     90),
        ('platform', 'system', 'system.api-action',    'system.api-action',    '接口权限项', 'sys/api-action',    'sys/ApiAction',     'x-fa fa-key',          100),
        ('platform', 'system', 'system.notification',  'system.notification',  '系统通知',   'sys/notification',  'sys/Notification',  'x-fa fa-bell',         110),
        ('platform', 'system', 'system.job',           'system.job',           '任务调度',   'sys/job',           'sys/Job',           'x-fa fa-clock',        120),
        ('platform', 'system', 'system.storage',       'system.storage',       '存储管理',   'sys/storage',       'sys/Storage',       'x-fa fa-hdd',          130),
        ('platform', 'system', 'system.security',      'system.security',      '安全与日志', 'sys/security',      null,                'x-fa fa-shield-alt',   140),

        ('community', 'content', 'content.blog',        'content.blog',        '博客文章',   'content/blog',        'content/Blog',       'x-fa fa-pen-nib',      10),
        ('community', 'content', 'content.blog-tag',    'content.blog-tag',    '博客标签',   'content/blog-tag',    'content/BlogTag',    'x-fa fa-tags',         20),
        ('community', 'content', 'content.forum',       'content.forum',       '论坛主题',   'content/forum',       'content/Forum',      'x-fa fa-comments',     30),
        ('community', 'content', 'content.forum-board', 'content.forum-board', '版块与版主', 'content/forum-board', 'content/ForumBoard', 'x-fa fa-layer-group',  40),
        ('community', 'content', 'content.space',       'content.space',       '社区动态',   'content/space',       'content/Space',      'x-fa fa-feather',      50),
        ('community', 'content', 'content.social',      'content.social',      '好友关系',   'content/social',      'content/Social',     'x-fa fa-user-friends', 60),
        ('community', 'content', 'content.chat',        'content.chat',        '聊天治理',   'content/chat',        'content/Chat',       'x-fa fa-comment-dots', 70),
        ('community', 'content', 'system.report',       'system.report',       '举报治理',   'sys/report',          'sys/Report',         'x-fa fa-flag',         80),

        ('community', 'video', 'video.category', 'video.category', '视频分类', 'video/category', 'video/Category', 'x-fa fa-tags',     10),
        ('community', 'video', 'video.list',     'video.list',     '视频管理', 'video/list',     'video/Video',    'x-fa fa-video',    20),
        ('community', 'video', 'video.comment',  'video.comment',  '评论管理', 'video/comment',  'video/Comment',  'x-fa fa-comments', 30),

        ('community', 'podcast', 'podcast.category', 'podcast.category', '播客分类', 'podcast/category', 'podcast/Category', 'x-fa fa-tags',    10),
        ('community', 'podcast', 'podcast.list',     'podcast.list',     '播客管理', 'podcast/list',     'podcast/Podcast',  'x-fa fa-podcast', 20),

        ('community', 'member', 'member.manage', 'member.manage', '会员管理', 'member/manage', 'sys/Member', 'x-fa fa-crown', 10)
), resolved as (
    select d.*, p.id as parent_id
    from menu_data d
    join sys_menu p
      on p.system_code = 'extjs'
     and p.code = d.parent_code
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
    name, route, component, icon, sort, visible, enabled, created_at)
select md5('aster.seed.extjs.menu.' || code)::uuid, parent_id, 'extjs', business_system_code, code, permission_code,
       name, route, component, icon, sort, true, true, now()
from resolved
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

-- 安全与日志下的三个真实叶子页。
with menu_data(code, permission_code, name, route, component, icon, sort) as (
    values
        ('system.blacklist',      'system.blacklist',      '黑名单',   'sys/blacklist',     'sys/Blacklist',    'x-fa fa-ban',          10),
        ('system.login-log',      'system.login-log',      '登录日志', 'sys/login-log',     'sys/LoginLog',     'x-fa fa-sign-in-alt',  20),
        ('system.operation-log',  'system.operation-log',  '操作日志', 'sys/operation-log', 'sys/OperationLog', 'x-fa fa-history',      30)
), security_parent as (
    select id from sys_menu where system_code = 'extjs' and code = 'system.security'
)
insert into sys_menu(
    id, parent_id, system_code, business_system_code, code, permission_code,
    name, route, component, icon, sort, visible, enabled, created_at)
select md5('aster.seed.extjs.menu.' || d.code)::uuid, p.id, 'extjs', 'platform', d.code, d.permission_code,
       d.name, d.route, d.component, d.icon, d.sort, true, true, now()
from menu_data d
cross join security_parent p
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

-- 旧 seed 的错误/重复入口不再进入正式菜单。
update sys_menu
set visible = false, enabled = false, updated_at = now()
where system_code = 'extjs'
  and (code = 'demo' or code like 'demo.%' or code in ('content.video', 'content.podcast'));

-- School 尚无 ExtJS 页面类，先停用；erp 行由 066 种子启用、030 增量 seed 按实现进度收口，
-- 这里不再整域停用 erp，避免单独重跑本文件时把 066/030 的末态覆盖掉。
update sys_menu
set visible = false, enabled = false, updated_at = now()
where system_code = 'extjs'
  and business_system_code = 'school';

-- 老角色中的聚合权限码已不再对应真实叶子，先删掉再补当前页面码。
delete from sys_role_permission permission
using sys_role role
where permission.role_id = role.id
  and role.code in ('SYSTEM_ADMIN', 'CONTENT_ADMIN', 'COMMUNITY_ADMIN', 'MEDIA_ADMIN', 'PLATFORM_OPS')
  and permission.permission_code in ('system.security', 'content.video', 'content.podcast');

with role_perm(role_code, perm_code) as (
    values
        ('SYSTEM_ADMIN', 'system.user'),
        ('SYSTEM_ADMIN', 'system.role'),
        ('SYSTEM_ADMIN', 'system.menu'),
        ('SYSTEM_ADMIN', 'system.org'),
        ('SYSTEM_ADMIN', 'system.department'),
        ('SYSTEM_ADMIN', 'system.employee'),
        ('SYSTEM_ADMIN', 'system.dict'),
        ('SYSTEM_ADMIN', 'system.i18n'),
        ('SYSTEM_ADMIN', 'system.config'),
        ('SYSTEM_ADMIN', 'system.api-action'),
        ('SYSTEM_ADMIN', 'system.notification'),
        ('SYSTEM_ADMIN', 'system.blacklist'),
        ('SYSTEM_ADMIN', 'system.login-log'),
        ('SYSTEM_ADMIN', 'system.operation-log'),

        ('CONTENT_ADMIN', 'content.blog'),
        ('CONTENT_ADMIN', 'content.blog-tag'),
        ('CONTENT_ADMIN', 'content.forum'),
        ('CONTENT_ADMIN', 'content.forum-board'),
        ('CONTENT_ADMIN', 'content.space'),
        ('CONTENT_ADMIN', 'video.category'),
        ('CONTENT_ADMIN', 'video.list'),
        ('CONTENT_ADMIN', 'video.comment'),
        ('CONTENT_ADMIN', 'podcast.category'),
        ('CONTENT_ADMIN', 'podcast.list'),
        ('CONTENT_ADMIN', 'system.report'),

        ('COMMUNITY_ADMIN', 'content.social'),
        ('COMMUNITY_ADMIN', 'content.chat'),
        ('COMMUNITY_ADMIN', 'content.forum'),
        ('COMMUNITY_ADMIN', 'content.forum-board'),
        ('COMMUNITY_ADMIN', 'system.report'),

        ('MEMBER_ADMIN', 'member.manage'),
        ('MEMBER_ADMIN', 'system.user'),

        ('MEDIA_ADMIN', 'video.category'),
        ('MEDIA_ADMIN', 'video.list'),
        ('MEDIA_ADMIN', 'video.comment'),
        ('MEDIA_ADMIN', 'podcast.category'),
        ('MEDIA_ADMIN', 'podcast.list'),

        ('PLATFORM_OPS', 'system.job'),
        ('PLATFORM_OPS', 'system.storage'),
        ('PLATFORM_OPS', 'system.config'),
        ('PLATFORM_OPS', 'system.login-log'),
        ('PLATFORM_OPS', 'system.operation-log'),

        ('LAYOUT_ADMIN', 'system.layout')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select role.id, role_perm.perm_code, now()
from role_perm
join sys_role role on role.code = role_perm.role_code
on conflict do nothing;

-- API Action 由 Host 自动同步。Seed 在已有库上负责把历史聚合码收敛到页面码。
update sys_api_action set permission_code = 'content.blog-tag', updated_at = now()
where url like '/api/v1/admin/blog/tags%';
update sys_api_action set permission_code = 'content.blog', updated_at = now()
where url like '/api/v1/admin/blog%' and url not like '/api/v1/admin/blog/tags%';

update sys_api_action set permission_code = 'content.forum-board', updated_at = now()
where url like '/api/v1/admin/forum/boards%' or url like '/api/v1/admin/forum/board-managers%';
update sys_api_action set permission_code = 'content.forum', updated_at = now()
where url like '/api/v1/admin/forum%'
  and url not like '/api/v1/admin/forum/boards%'
  and url not like '/api/v1/admin/forum/board-managers%';

update sys_api_action set permission_code = 'content.space', updated_at = now() where url like '/api/v1/admin/space%';
update sys_api_action set permission_code = 'content.social', updated_at = now() where url like '/api/v1/admin/social%';
update sys_api_action set permission_code = 'content.chat', updated_at = now() where url like '/api/v1/admin/chat%';

update sys_api_action set permission_code = 'video.category', updated_at = now()
where url like '/api/v1/admin/video/categories%';
update sys_api_action set permission_code = 'video.comment', updated_at = now()
where url like '/api/v1/admin/video/comments%' or url like '/api/v1/admin/video/danmaku%';
update sys_api_action set permission_code = 'video.list', updated_at = now()
where url like '/api/v1/admin/video/videos%';

update sys_api_action set permission_code = 'podcast.category', updated_at = now()
where url like '/api/v1/admin/podcast/categories%';
update sys_api_action set permission_code = 'podcast.list', updated_at = now()
where url like '/api/v1/admin/podcast/podcasts%';

update sys_api_action set permission_code = 'member.manage', updated_at = now() where url like '/api/v1/admin/members%';
update sys_api_action set permission_code = 'system.job', updated_at = now() where url like '/api/v1/admin/jobs%';
update sys_api_action set permission_code = 'system.storage', updated_at = now() where url like '/api/v1/admin/storage%';

update sys_api_action set permission_code = 'system.user', updated_at = now() where url like '/api/v1/admin/system/users%';
update sys_api_action set permission_code = 'system.role', updated_at = now() where url like '/api/v1/admin/system/roles%';
update sys_api_action set permission_code = 'system.menu', updated_at = now() where url like '/api/v1/admin/system/menus%';
update sys_api_action set permission_code = 'system.api-action', updated_at = now() where url like '/api/v1/admin/system/api-actions%';
update sys_api_action set permission_code = 'system.org', updated_at = now() where url like '/api/v1/admin/system/orgs%';
update sys_api_action set permission_code = 'system.department', updated_at = now() where url like '/api/v1/admin/system/departments%';
update sys_api_action set permission_code = 'system.employee', updated_at = now() where url like '/api/v1/admin/system/employees%';
update sys_api_action set permission_code = 'system.dict', updated_at = now() where url like '/api/v1/admin/system/dicts%';
update sys_api_action set permission_code = 'system.i18n', updated_at = now() where url like '/api/v1/admin/system/i18n%';
update sys_api_action set permission_code = 'system.config', updated_at = now() where url like '/api/v1/admin/system/configs%';
update sys_api_action set permission_code = 'system.blacklist', updated_at = now() where url like '/api/v1/admin/system/blacklist%';
update sys_api_action set permission_code = 'system.login-log', updated_at = now() where url like '/api/v1/admin/system/login-logs%';
update sys_api_action set permission_code = 'system.operation-log', updated_at = now() where url like '/api/v1/admin/system/operation-logs%';
update sys_api_action set permission_code = 'system.notification', updated_at = now() where url like '/api/v1/admin/system/notifications%';
update sys_api_action set permission_code = 'system.report', updated_at = now() where url like '/api/v1/admin/system/reports%';
update sys_api_action set permission_code = 'system.layout', updated_at = now() where url like '/api/v1/admin/system/grid-layouts%';

-- sys_menu_button / sys_function_action 当前不补普通 CRUD。
-- 只有 Workflow 发布、终止、改派、纠错等需要独立授权的高风险动作才进入动作权限表。
