-- School 培养方案与毕业资格审查权限。客户端页面完成前不创建占位菜单。
with actions(code,name,description) as (
    values
        ('school.student.graduation','毕业资格管理','维护培养方案并查询毕业资格审查结果'),
        ('school.student.graduation.plan-publish','发布培养方案','冻结培养方案版本用于毕业资格审查'),
        ('school.student.graduation.check','执行毕业审查','按已发布培养方案和已发布成绩生成毕业资格快照')
)
insert into sys_function_action(id,code,name,description,enabled,created_at)
select md5('aster.action.' || code)::uuid,code,name,description,true,now() from actions
on conflict(code) do update set name=excluded.name,description=excluded.description,enabled=true,updated_at=now();

insert into sys_role_permission(role_id,permission_code,created_at)
select role.id,permissions.code,now()
  from sys_role role
  cross join (values
      ('school.student.graduation'),
      ('school.student.graduation.plan-publish'),
      ('school.student.graduation.check')) permissions(code)
 where role.code='SYSTEM_ADMIN'
on conflict do nothing;

update sys_api_action
   set permission_code='school.student.graduation',updated_at=now()
 where url like '/api/v1/admin/school/training-plans%'
    or url like '/api/v1/admin/school/graduation-checks%';

update sys_api_action
   set permission_code='school.student.graduation.plan-publish',updated_at=now()
 where http_method='POST' and url like '/api/v1/admin/school/training-plans/%/publish';

update sys_api_action
   set permission_code='school.student.graduation.check',updated_at=now()
 where http_method='POST' and url='/api/v1/admin/school/graduation-checks';
