-- AdminWeb 本地开发资源种子。
-- 目标：真实 Core 接口联调时，为 AdminWeb(system_code=admin) 补齐可用菜单、权限资源和 hui 开发管理员授权。
-- 本文件只会在 DbInit --seed 时执行，不进入正式迁移链。

-- 1. AdminWeb 顶级菜单 / 业务首页。
insert into sys_menu
    (id, parent_id, system_code, business_system_code, code, permission_code, name, route, component, icon, sort, visible, enabled, created_at)
values
    (md5('aster.seed.admin-menu.platform.home')::uuid, null, 'admin', 'platform', 'platform.home', 'platform.home', '平台工作台', 'dashboard', 'dashboard', 'iconfont icon-zhuye', 10, true, true, now()),
    (md5('aster.seed.admin-menu.platform.system')::uuid, null, 'admin', 'platform', 'platform.system', 'platform.system', '系统管理', 'system', null, 'iconfont icon-xitongfanhui', 20, true, true, now()),
    (md5('aster.seed.admin-menu.platform.ops')::uuid, null, 'admin', 'platform', 'platform.ops', 'platform.ops', '平台运维', 'ops', null, 'iconfont icon-xitongfanhui', 30, true, true, now()),

    (md5('aster.seed.admin-menu.community.home')::uuid, null, 'admin', 'community', 'community.home', 'community.home', '社区工作台', 'community/dashboard', 'dashboard', 'iconfont icon-zhuye', 10, true, true, now()),
    (md5('aster.seed.admin-menu.community.content')::uuid, null, 'admin', 'community', 'community.content', 'community.content', '内容治理', 'content', null, 'iconfont icon-neirongxiezuo', 20, true, true, now()),
    (md5('aster.seed.admin-menu.community.social')::uuid, null, 'admin', 'community', 'community.social', 'community.social', '社区关系', 'social', null, 'iconfont icon-xianliaoshequ', 30, true, true, now()),
    (md5('aster.seed.admin-menu.community.member')::uuid, null, 'admin', 'community', 'community.member', 'community.member', '会员运营', 'member', null, 'iconfont icon-yonghu', 40, true, true, now()),

    (md5('aster.seed.admin-menu.mall.home')::uuid, null, 'admin', 'mall', 'mall.home', 'mall.manage', '会员购工作台', 'mall/dashboard', 'dashboard', 'iconfont icon-zhuye', 10, true, true, now()),
    (md5('aster.seed.admin-menu.mall.manage')::uuid, null, 'admin', 'mall', 'mall.manage', 'mall.manage', '商城管理', 'mall', null, 'iconfont icon-shangcheng', 20, true, true, now()),

    (md5('aster.seed.admin-menu.oa.home')::uuid, null, 'admin', 'oa', 'oa.home', 'oa.manage', 'OA 工作台', 'oa/dashboard', 'dashboard', 'iconfont icon-zhuye', 10, true, true, now()),
    (md5('aster.seed.admin-menu.oa.workflow')::uuid, null, 'admin', 'oa', 'oa.workflow', 'workflow.application.view', '流程中心', 'workflow', null, 'iconfont icon-qiehuan', 20, true, true, now()),
    (md5('aster.seed.admin-menu.oa.admin')::uuid, null, 'admin', 'oa', 'oa.admin', 'oa.manage', '行政管理', 'oa', null, 'iconfont icon-xitongfanhui', 30, true, true, now()),

    (md5('aster.seed.admin-menu.erp.home')::uuid, null, 'admin', 'erp', 'erp.home', 'erp.master.project', 'ERP 工作台', 'erp/home', null, 'iconfont icon-zu', 10, true, true, now())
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

-- 2. AdminWeb 当前已经真实存在的页面菜单。
with menu_data(parent_code, business_system_code, code, permission_code, name, route, component, icon, sort) as (
    values
        ('platform.system', 'platform', 'system.user', 'system.user', '用户管理', 'system/user', 'system/user', 'iconfont icon-yonghu', 10),
        ('platform.system', 'platform', 'system.role', 'system.role', '角色权限', 'system/role', 'system/role', 'iconfont icon-tongxunlu', 20),
        ('platform.system', 'platform', 'system.menu', 'system.menu', '菜单资源', 'system/menu', 'system/menu', 'iconfont icon-paixu', 30),
        ('platform.system', 'platform', 'system.org', 'system.org', '组织管理', 'system/org', 'system/org', 'iconfont icon-zu', 40),
        ('platform.system', 'platform', 'system.department', 'system.org', '部门管理', 'system/department', 'system/department', 'iconfont icon-zu', 50),
        ('platform.system', 'platform', 'system.employee', 'system.org', '员工管理', 'system/employee', 'system/employee', 'iconfont icon-yonghurenwu', 60),
        ('platform.system', 'platform', 'system.dict', 'system.dict', '数据字典', 'system/dict', 'system/dict', 'iconfont icon-neirongxiezuo', 70),
        ('platform.system', 'platform', 'system.i18n', 'system.dict', '多语言', 'system/i18n', 'system/i18n', 'iconfont icon-weibiaoti556', 80),
        ('platform.system', 'platform', 'system.config', 'system.config', '系统配置', 'system/config', 'system/config', 'iconfont icon-xitongfanhui', 90),
        ('platform.system', 'platform', 'system.api-action', 'system.api-action', '接口资源', 'system/api-action', 'system/api-action', 'iconfont icon-lianjiehebing', 100),
        ('platform.system', 'platform', 'system.blacklist', 'system.security', '黑名单', 'system/blacklist', 'system/blacklist', 'iconfont icon-bell-off', 110),
        ('platform.system', 'platform', 'system.login-log', 'system.security', '登录日志', 'system/login-log', 'system/login-log', 'iconfont icon-chakan', 120),
        ('platform.system', 'platform', 'system.audit-log', 'system.security', '操作日志', 'system/audit-log', 'system/audit-log', 'iconfont icon-chakan', 130),
        ('platform.system', 'platform', 'system.notification', 'system.notification', '系统通知', 'system/notification', 'system/notification', 'iconfont icon-xiaoxi', 140),
        ('platform.system', 'platform', 'system.report', 'system.report', '举报治理', 'system/report', 'system/report', 'iconfont icon-jubao', 150),
        ('platform.ops', 'platform', 'system.job', 'system.job', '任务调度', 'ops/job', 'ops/job', 'iconfont icon-shizhong', 10),
        ('platform.ops', 'platform', 'system.storage', 'system.storage', '文件存储', 'storage/file', 'storage/file', 'iconfont icon-jianqiewenjian', 20),

        ('community.content', 'community', 'content.post', 'content.blog', '动态 / 博客', 'content/post', 'content/post', 'iconfont icon-neirongxiezuo', 10),
        ('community.content', 'community', 'content.tag', 'content.blog', '内容标签', 'content/tag', 'content/tag', 'iconfont icon-shoucang', 20),
        ('community.content', 'community', 'content.comment', 'content.blog', '评论治理', 'content/comment', 'content/comment', 'iconfont icon-pinglun', 30),
        ('community.content', 'community', 'content.forum-board', 'content.forum', '论坛版块', 'content/forum-board', 'content/forum-board', 'iconfont icon-xianliaoshequ', 40),
        ('community.content', 'community', 'content.forum-topic', 'content.forum', '论坛主题', 'content/forum-topic', 'content/forum-topic', 'iconfont icon-neirongxiezuo', 50),
        ('community.content', 'community', 'content.space', 'content.space', '空间动态', 'content/space', 'content/space', 'iconfont icon-xianliaoshequ', 60),
        ('community.content', 'community', 'content.game', 'content.game', '游戏内容', 'content/game', 'content/game', 'iconfont icon-lanqiu', 70),
        ('community.content', 'community', 'content.video', 'content.video', '视频管理', 'content/video', 'content/video', 'iconfont icon-shipin', 80),
        ('community.content', 'community', 'content.video-comment', 'content.video', '视频评论', 'content/video-comment', 'content/video-comment', 'iconfont icon-pinglun', 90),
        ('community.content', 'community', 'content.danmaku', 'content.video', '弹幕治理', 'content/danmaku', 'content/danmaku', 'iconfont icon-pinglun', 100),
        ('community.content', 'community', 'content.podcast', 'content.podcast', '播客管理', 'content/podcast', 'content/podcast', 'iconfont icon-yy', 110),
        ('community.social', 'community', 'content.social', 'content.social', '关系管理', 'social/relation', 'social/relation', 'iconfont icon-zu', 10),
        ('community.social', 'community', 'content.chat', 'content.chat', '聊天治理', 'social/chat', 'social/chat', 'iconfont icon-pinglun', 20),
        ('community.member', 'community', 'member.manage', 'member.manage', '会员管理', 'system/member', 'system/member', 'iconfont icon-yonghu', 10),

        ('mall.manage', 'mall', 'mall.category', 'mall.manage', '商品分类', 'mall/category', 'mall/category', 'iconfont icon-fenzhi', 10),
        ('mall.manage', 'mall', 'mall.product', 'mall.manage', '商品管理', 'mall/product', 'mall/product', 'iconfont icon-shangcheng', 20),
        ('mall.manage', 'mall', 'mall.order', 'mall.manage', '订单管理', 'mall/order', 'mall/order', 'iconfont icon-charuwenben', 30),
        ('mall.manage', 'mall', 'mall.after-sale', 'mall.manage', '售后治理', 'mall/after-sale', 'mall/after-sale', 'iconfont icon-charuwenben', 40),

        ('oa.workflow', 'oa', 'workflow.designer', 'workflow.application.view', '流程设计器', 'workflow/designer', 'workflow/designer', 'iconfont icon-qiehuan', 10),
        ('oa.workflow', 'oa', 'workflow.todo', 'workflow.manage', '流程任务', 'workflow/todo', 'workflow/todo', 'iconfont icon-renwu', 20),
        ('oa.workflow', 'oa', 'workflow.application', 'workflow.application.view', '流程应用', 'workflow/application', 'workflow/application', 'iconfont icon-shuju', 30),
        ('oa.workflow', 'oa', 'workflow.route', 'workflow.application.view', '流程路由', 'workflow/route', 'workflow/route', 'iconfont icon-lianjiehebing', 40),
        ('oa.workflow', 'oa', 'workflow.instance', 'workflow.manage', '实例监控', 'workflow/instance', 'workflow/instance', 'iconfont icon-chakan', 50),

        ('oa.admin', 'oa', 'oa.notice', 'oa.manage', '公告管理', 'oa/notice', 'oa/notice', 'iconfont icon-xiaoxi', 10),
        ('oa.admin', 'oa', 'oa.request', 'oa.manage', '行政单据', 'oa/request', 'oa/request', 'iconfont icon-charuwenben', 20),
        ('oa.admin', 'oa', 'oa.meeting-room', 'oa.manage', '会议室', 'oa/meeting-room', 'oa/meeting-room', 'iconfont icon-zu', 30),

        ('erp.home', 'erp', 'erp.partner', 'erp.master.supplier', '往来单位', 'erp/partner', 'erp/partner', 'iconfont icon-zu', 10),
        ('erp.home', 'erp', 'erp.inventory', 'erp.master.material', '库存基础', 'erp/inventory', 'erp/inventory', 'iconfont icon-zu', 20)
), resolved as (
    select md5('aster.seed.admin-menu.' || d.code)::uuid as id,
           p.id as parent_id,
           d.business_system_code,
           d.code,
           d.permission_code,
           d.name,
           d.route,
           d.component,
           d.icon,
           d.sort
      from menu_data d
      join sys_menu p
        on p.system_code = 'admin'
       and p.code = d.parent_code
)
insert into sys_menu
    (id, parent_id, system_code, business_system_code, code, permission_code, name, route, component, icon, sort, visible, enabled, created_at)
select id, parent_id, 'admin', business_system_code, code, permission_code, name, route, component, icon, sort, true, true, now()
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

-- 3. AdminWeb 页面中实际使用的按钮 / 动作权限资源。
-- sys_function_action 用作统一权限资源；sys_menu_button 同步给菜单资源页查看。
with action_data(code, name, description) as (
    values
        ('system.user.view', '查看用户', '查询用户与用户详情'),
        ('system.user.save', '维护用户', '新增或修改用户'),
        ('system.user.delete', '删除用户', '删除用户'),
        ('system.user.reset-password', '重置密码', '管理员重置用户密码'),
        ('system.org.view', '查看组织', '查询组织、部门和员工'),
        ('system.org.save', '维护组织', '新增或修改组织、部门和员工'),
        ('system.org.delete', '删除组织', '删除组织或部门'),
        ('system.role.view', '查看角色', '查询角色与权限'),
        ('system.role.save', '维护角色', '新增或修改角色权限'),
        ('system.role.delete', '删除角色', '删除角色'),
        ('system.dict.view', '查看字典', '查询字典及多语言资源'),
        ('system.dict.save', '维护字典', '新增或修改字典资源'),
        ('system.dict.delete', '删除字典', '删除字典资源'),
        ('system.menu.view', '查看菜单', '查看菜单、按钮与动作资源'),
        ('system.menu.save', '维护菜单', '新增或修改菜单、按钮与动作资源'),
        ('system.menu.delete', '删除菜单', '删除菜单、按钮与动作资源'),
        ('system.report.handle', '处理举报', '处理平台举报'),
        ('content.post.save', '维护内容', '新增或修改动态 / 博客'),
        ('content.post.delete', '删除内容', '删除动态 / 博客'),
        ('content.tag.save', '维护标签', '新增或修改内容标签'),
        ('content.tag.delete', '删除标签', '删除内容标签'),
        ('content.comment.audit', '审核评论', '审核或屏蔽评论'),
        ('content.comment.delete', '删除评论', '删除评论'),
        ('content.video.audit', '审核视频', '审核、上架或下架视频'),
        ('content.video.delete', '删除视频', '删除视频'),
        ('content.video.comment.audit', '审核视频评论', '审核视频评论'),
        ('content.video.comment.delete', '删除视频评论', '删除视频评论'),
        ('content.video.danmaku.audit', '审核弹幕', '审核或屏蔽弹幕'),
        ('content.video.danmaku.delete', '删除弹幕', '删除弹幕'),
        ('content.podcast.audit', '审核播客', '审核、发布或下架播客'),
        ('content.podcast.delete', '删除播客', '删除播客'),
        ('admin.jobs.save', '维护任务', '新增或修改调度任务')
)
insert into sys_function_action(id, menu_id, code, name, description, enabled, created_at)
select md5('aster.seed.admin-action.' || a.code)::uuid,
       null,
       a.code,
       a.name,
       a.description,
       true,
       now()
  from action_data a
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

with button_data(menu_code, code, name, sort) as (
    values
        ('system.user', 'system.user.save', '保存', 10),
        ('system.user', 'system.user.reset-password', '重置密码', 20),
        ('system.user', 'system.user.delete', '删除', 30),
        ('system.role', 'system.role.save', '保存', 10),
        ('system.role', 'system.role.delete', '删除', 20),
        ('system.menu', 'system.menu.save', '保存', 10),
        ('system.menu', 'system.menu.delete', '删除', 20),
        ('system.dict', 'system.dict.save', '保存', 10),
        ('system.dict', 'system.dict.delete', '删除', 20),
        ('system.report', 'system.report.handle', '处理', 10),
        ('content.post', 'content.post.save', '保存', 10),
        ('content.post', 'content.post.delete', '删除', 20),
        ('content.tag', 'content.tag.save', '保存', 10),
        ('content.tag', 'content.tag.delete', '删除', 20),
        ('content.comment', 'content.comment.audit', '审核', 10),
        ('content.comment', 'content.comment.delete', '删除', 20),
        ('content.video', 'content.video.audit', '审核', 10),
        ('content.video', 'content.video.delete', '删除', 20),
        ('content.video-comment', 'content.video.comment.audit', '审核', 10),
        ('content.video-comment', 'content.video.comment.delete', '删除', 20),
        ('content.danmaku', 'content.video.danmaku.audit', '审核', 10),
        ('content.danmaku', 'content.video.danmaku.delete', '删除', 20),
        ('content.podcast', 'content.podcast.audit', '审核', 10),
        ('content.podcast', 'content.podcast.delete', '删除', 20),
        ('system.job', 'admin.jobs.save', '保存', 10)
), resolved as (
    select m.id as menu_id, b.code, b.name, b.sort
      from button_data b
      join sys_menu m
        on m.system_code = 'admin'
       and m.code = b.menu_code
)
insert into sys_menu_button(id, menu_id, code, name, sort, enabled, created_at)
select md5('aster.seed.admin-button.' || r.code)::uuid,
       r.menu_id,
       r.code,
       r.name,
       r.sort,
       true,
       now()
  from resolved r
on conflict (menu_id, code) do update
set name = excluded.name,
    sort = excluded.sort,
    enabled = true,
    updated_at = now();

-- 4. 给已有管理角色补齐页面与按钮权限。
-- ADMINISTRATOR 仍由固定角色返回 "*"；下面主要用于测试普通管理角色。
with role_perm(role_code, perm_code) as (
    values
        ('SYSTEM_ADMIN', 'platform.home'),
        ('SYSTEM_ADMIN', 'system.user'),
        ('SYSTEM_ADMIN', 'system.user.view'),
        ('SYSTEM_ADMIN', 'system.user.save'),
        ('SYSTEM_ADMIN', 'system.user.delete'),
        ('SYSTEM_ADMIN', 'system.user.reset-password'),
        ('SYSTEM_ADMIN', 'system.role'),
        ('SYSTEM_ADMIN', 'system.role.view'),
        ('SYSTEM_ADMIN', 'system.role.save'),
        ('SYSTEM_ADMIN', 'system.role.delete'),
        ('SYSTEM_ADMIN', 'system.menu'),
        ('SYSTEM_ADMIN', 'system.menu.view'),
        ('SYSTEM_ADMIN', 'system.menu.save'),
        ('SYSTEM_ADMIN', 'system.menu.delete'),
        ('SYSTEM_ADMIN', 'system.org'),
        ('SYSTEM_ADMIN', 'system.org.view'),
        ('SYSTEM_ADMIN', 'system.org.save'),
        ('SYSTEM_ADMIN', 'system.org.delete'),
        ('SYSTEM_ADMIN', 'system.dict'),
        ('SYSTEM_ADMIN', 'system.dict.view'),
        ('SYSTEM_ADMIN', 'system.dict.save'),
        ('SYSTEM_ADMIN', 'system.dict.delete'),
        ('SYSTEM_ADMIN', 'system.config'),
        ('SYSTEM_ADMIN', 'system.api-action'),
        ('SYSTEM_ADMIN', 'system.security'),
        ('SYSTEM_ADMIN', 'system.notification'),
        ('SYSTEM_ADMIN', 'system.report'),
        ('SYSTEM_ADMIN', 'system.report.handle'),
        ('SYSTEM_ADMIN', 'system.job'),
        ('SYSTEM_ADMIN', 'admin.jobs.save'),
        ('SYSTEM_ADMIN', 'system.storage'),
        ('SYSTEM_ADMIN', 'oa.manage'),
        ('SYSTEM_ADMIN', 'workflow.manage'),
        ('SYSTEM_ADMIN', 'workflow.application.view'),
        ('SYSTEM_ADMIN', 'workflow.application.edit'),
        ('SYSTEM_ADMIN', 'workflow.application.publish'),
        ('SYSTEM_ADMIN', 'erp.master.project'),
        ('SYSTEM_ADMIN', 'erp.master.supplier'),
        ('SYSTEM_ADMIN', 'erp.master.customer'),
        ('SYSTEM_ADMIN', 'erp.master.uom'),
        ('SYSTEM_ADMIN', 'erp.master.currency'),
        ('SYSTEM_ADMIN', 'erp.master.material-category'),
        ('SYSTEM_ADMIN', 'erp.master.material'),
        ('SYSTEM_ADMIN', 'erp.master.warehouse'),

        ('CONTENT_ADMIN', 'community.home'),
        ('CONTENT_ADMIN', 'content.blog'),
        ('CONTENT_ADMIN', 'content.post.save'),
        ('CONTENT_ADMIN', 'content.post.delete'),
        ('CONTENT_ADMIN', 'content.tag.save'),
        ('CONTENT_ADMIN', 'content.tag.delete'),
        ('CONTENT_ADMIN', 'content.comment.audit'),
        ('CONTENT_ADMIN', 'content.comment.delete'),
        ('CONTENT_ADMIN', 'content.forum'),
        ('CONTENT_ADMIN', 'content.space'),
        ('CONTENT_ADMIN', 'content.game'),
        ('CONTENT_ADMIN', 'content.video'),
        ('CONTENT_ADMIN', 'content.video.audit'),
        ('CONTENT_ADMIN', 'content.video.delete'),
        ('CONTENT_ADMIN', 'content.video.comment.audit'),
        ('CONTENT_ADMIN', 'content.video.comment.delete'),
        ('CONTENT_ADMIN', 'content.video.danmaku.audit'),
        ('CONTENT_ADMIN', 'content.video.danmaku.delete'),
        ('CONTENT_ADMIN', 'content.podcast'),
        ('CONTENT_ADMIN', 'content.podcast.audit'),
        ('CONTENT_ADMIN', 'content.podcast.delete'),

        ('COMMUNITY_ADMIN', 'community.home'),
        ('COMMUNITY_ADMIN', 'content.social'),
        ('COMMUNITY_ADMIN', 'content.chat'),
        ('COMMUNITY_ADMIN', 'content.forum'),

        ('MEMBER_ADMIN', 'community.home'),
        ('MEMBER_ADMIN', 'member.manage'),

        ('MEDIA_ADMIN', 'community.home'),
        ('MEDIA_ADMIN', 'content.video'),
        ('MEDIA_ADMIN', 'content.video.audit'),
        ('MEDIA_ADMIN', 'content.video.delete'),
        ('MEDIA_ADMIN', 'content.video.comment.audit'),
        ('MEDIA_ADMIN', 'content.video.comment.delete'),
        ('MEDIA_ADMIN', 'content.video.danmaku.audit'),
        ('MEDIA_ADMIN', 'content.video.danmaku.delete'),
        ('MEDIA_ADMIN', 'content.podcast'),
        ('MEDIA_ADMIN', 'content.podcast.audit'),
        ('MEDIA_ADMIN', 'content.podcast.delete'),

        ('PLATFORM_OPS', 'platform.home'),
        ('PLATFORM_OPS', 'system.job'),
        ('PLATFORM_OPS', 'admin.jobs.save'),
        ('PLATFORM_OPS', 'system.storage'),
        ('PLATFORM_OPS', 'system.config'),
        ('PLATFORM_OPS', 'system.security'),
        ('PLATFORM_OPS', 'oa.manage'),
        ('PLATFORM_OPS', 'workflow.manage'),
        ('PLATFORM_OPS', 'workflow.application.view')
)
insert into sys_role_permission(role_id, permission_code, created_at)
select r.id, p.perm_code, now()
  from role_perm p
  join sys_role r on r.code = p.role_code
on conflict do nothing;

-- 5. 本地 hui 账号属于开发种子账号：确保它关联到固定 ADMINISTRATOR，直接得到 "*"。
insert into sys_role(id, code, name, description, enabled, created_at, updated_at)
values (md5('aster.seed.role.local-admin')::uuid, 'LOCAL_ADMIN', '本地管理员', 'DbInit --seed 本地开发角色', true, now(), now())
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    enabled = true,
    updated_at = now();

insert into sys_role_fixed_role(role_id, fixed_role_id, created_at)
select r.id, f.id, now()
  from sys_role r
  join sys_fixed_role f on f.code = 'ADMINISTRATOR'
 where r.code = 'LOCAL_ADMIN'
on conflict do nothing;

insert into sys_user_role(user_id, role_id, created_at)
select u.id, r.id, now()
  from sys_user u
  join sys_role r on r.code = 'LOCAL_ADMIN'
 where u.account = 'hui' or u.login_name = 'hui'
on conflict do nothing;

