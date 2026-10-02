-- 先登记接口权限；客户端页面完成前不创建占位菜单。
with actions(code,name,description) as (
    values ('school.student.aid','奖学金与资助管理','项目草稿、申请查询和处置历史'),
        ('school.student.aid.publish','发布资助项目','冻结资助规则并开放学生申请'),
        ('school.student.aid.close','关闭资助项目','待审处理完毕后关闭项目'),
        ('school.student.aid.review','审核资助申请','评定资格并占用名额与预算')
)
insert into sys_function_action(id,code,name,description,enabled,created_at)
select md5('aster.action.' || code)::uuid,code,name,description,true,now() from actions
on conflict(code) do update set name=excluded.name,description=excluded.description,enabled=true,updated_at=now();
insert into sys_role_permission(role_id,permission_code,created_at)
select role.id,permissions.code,now() from sys_role role
cross join (values ('school.student.aid'),('school.student.aid.publish'),('school.student.aid.close'),('school.student.aid.review')) permissions(code)
where role.code='SYSTEM_ADMIN' on conflict do nothing;
update sys_api_action set permission_code='school.student.aid',updated_at=now() where url like '/api/v1/admin/school/aid/%';
update sys_api_action set permission_code='school.student.aid.publish',updated_at=now()
where http_method='POST' and url like '/api/v1/admin/school/aid/programs/%/publish';
update sys_api_action set permission_code='school.student.aid.close',updated_at=now()
where http_method='POST' and url like '/api/v1/admin/school/aid/programs/%/close';
update sys_api_action set permission_code='school.student.aid.review',updated_at=now()
where http_method='POST' and url like '/api/v1/admin/school/aid/applications/%/review';
