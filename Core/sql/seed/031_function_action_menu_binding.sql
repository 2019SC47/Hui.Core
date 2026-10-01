-- 权限目录接口（GET /api/v1/admin/system/menus/permission-catalog）要求每个功能动作能定位到所属页面。
-- 旧 Seed 已进入执行历史，这里用增量 Seed 把未绑定菜单的功能动作统一绑到 admin 客户端的自然页面；
-- 之后目录的动作归属只读功能动作自身绑定，按钮绑定只作兜底。
with binding(action_code, menu_code) as (
    values
        ('system.user.view', 'system.user'),
        ('system.user.save', 'system.user'),
        ('system.user.delete', 'system.user'),
        ('system.user.reset-password', 'system.user'),
        ('system.org.view', 'system.org'),
        ('system.org.save', 'system.org'),
        ('system.org.delete', 'system.org'),
        ('system.role.view', 'system.role'),
        ('system.role.save', 'system.role'),
        ('system.role.delete', 'system.role'),
        ('system.dict.view', 'system.dict'),
        ('system.dict.save', 'system.dict'),
        ('system.dict.delete', 'system.dict'),
        ('system.menu.view', 'system.menu'),
        ('system.menu.save', 'system.menu'),
        ('system.menu.delete', 'system.menu'),
        ('system.report.handle', 'system.report'),
        ('admin.jobs.save', 'system.job'),
        ('content.post.save', 'content.post'),
        ('content.post.delete', 'content.post'),
        ('content.tag.save', 'content.tag'),
        ('content.tag.delete', 'content.tag'),
        ('content.comment.audit', 'content.comment'),
        ('content.comment.delete', 'content.comment'),
        ('content.video.audit', 'content.video'),
        ('content.video.delete', 'content.video'),
        ('content.video.comment.audit', 'content.video-comment'),
        ('content.video.comment.delete', 'content.video-comment'),
        ('content.video.danmaku.audit', 'content.danmaku'),
        ('content.video.danmaku.delete', 'content.danmaku'),
        ('content.podcast.audit', 'content.podcast'),
        ('content.podcast.delete', 'content.podcast'),
        ('workflow.application.view', 'workflow.designer'),
        ('workflow.application.edit', 'workflow.designer'),
        ('workflow.application.publish', 'workflow.designer'),
        ('workflow.instance.suspend', 'oa.workflow'),
        ('workflow.instance.resume', 'oa.workflow'),
        ('workflow.instance.terminate', 'oa.workflow'),
        ('workflow.task.reassign', 'oa.workflow'),
        ('workflow.runtime.retry', 'oa.workflow'),
        ('workflow.runtime.correct', 'oa.workflow'),
        ('school.grade.publish', 'school.teaching.grade'),
        ('school.grade.correct', 'school.teaching.grade')
)
update sys_function_action action
   set menu_id = menu.id,
       updated_at = now()
  from binding
  join sys_menu menu
    on menu.system_code = 'admin'
   and menu.code = binding.menu_code
 where action.code = binding.action_code
   and action.menu_id is null;
