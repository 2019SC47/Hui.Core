-- ExtJS School 毕业资格页面增量启用。
-- 068 登记 school.student.graduation 时页面尚不存在，保持隐藏停用。
-- 049 已登记三个动作码；这里按同一顺序再对齐端点，覆盖 049 执行时接口行尚未同步的库。
update sys_menu
set visible = true,
    enabled = true,
    updated_at = now()
where system_code = 'extjs'
  and code = 'school.student.graduation';

update sys_api_action
   set permission_code = 'school.student.graduation',
       updated_at = now()
 where url like '/api/v1/admin/school/training-plans%'
    or url like '/api/v1/admin/school/graduation-checks%';

update sys_api_action
   set permission_code = 'school.student.graduation.plan-publish',
       updated_at = now()
 where http_method = 'POST'
   and url like '/api/v1/admin/school/training-plans/%/publish';

update sys_api_action
   set permission_code = 'school.student.graduation.check',
       updated_at = now()
 where http_method = 'POST'
   and url = '/api/v1/admin/school/graduation-checks';
