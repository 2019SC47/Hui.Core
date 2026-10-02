-- 页面未开发，不创建或启用菜单；只登记接口权限与高风险动作。
with actions(code, name, description) as (
    values
        ('school.student.award-discipline', '学生奖惩管理', '查询、录入、编辑草稿、取消和查看操作历史'),
        ('school.student.award-discipline.publish', '发布学生奖惩', '正式发布奖励或处分记录，学生本人可见'),
        ('school.student.award-discipline.revoke', '撤销学生奖惩', '撤销已发布记录并保留原始历史')
)
insert into sys_function_action(id,code,name,description,enabled,created_at)
select md5('aster.action.' || code)::uuid,code,name,description,true,now() from actions
on conflict(code) do update set name=excluded.name,description=excluded.description,enabled=true,updated_at=now();

insert into sys_role_permission(role_id,permission_code,created_at)
select role.id,permissions.code,now()
from sys_role role
cross join (values ('school.student.award-discipline'),('school.student.award-discipline.publish'),('school.student.award-discipline.revoke')) permissions(code)
where role.code='SYSTEM_ADMIN'
on conflict do nothing;

update sys_api_action set permission_code='school.student.award-discipline',updated_at=now()
where url like '/api/v1/admin/school/student/award-disciplines%';
update sys_api_action set permission_code='school.student.award-discipline.publish',updated_at=now()
where http_method='POST' and url like '/api/v1/admin/school/student/award-disciplines%/publish';
update sys_api_action set permission_code='school.student.award-discipline.revoke',updated_at=now()
where http_method='POST' and url like '/api/v1/admin/school/student/award-disciplines%/revoke';
