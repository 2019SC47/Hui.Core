insert into sys_function_action(id, code, name, description, enabled, created_at)
values
    (gen_random_uuid(), 'school.grade.publish', '发布课程成绩', '将教学班已提交成绩正式发布给学生', true, now()),
    (gen_random_uuid(), 'school.grade.correct', '更正已发布成绩', '更正已发布成绩并强制保留前后值、原因与操作教师审计', true, now())
on conflict (code) do nothing;

insert into sys_role_permission(role_id, permission_code, created_at)
select r.id, p.permission_code, now()
from sys_role r
cross join (
    values
        ('school.grade.publish'),
        ('school.grade.correct')
) p(permission_code)
where r.code = 'SYSTEM_ADMIN'
on conflict do nothing;
