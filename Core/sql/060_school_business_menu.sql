-- School 接入 businessSystemCode 二维菜单模型。
-- AdminWeb / ExtJS 共用逻辑菜单编码和权限编码，只保留各自的 route / component。

update sys_business_system
set icon = 'iconfont icon-neirongxiezuo',
    updated_at = now()
where code = 'school';

with menu_data(system_code, parent_code, code, name, route, component, icon, sort, permission_code) as (
    values
        ('admin', null, 'school.home', '学校首页', 'school/home', 'school/Home', 'iconfont icon-zhuye', 10, 'school.home'),
        ('admin', null, 'school.org', '学校组织', 'school/org', null, 'iconfont icon-zu', 20, 'school.org'),
        ('admin', 'school.org', 'school.org.school', '学校', 'school/org/school', 'school/org/School', 'iconfont icon-zhuye', 10, 'school.org.school'),
        ('admin', 'school.org', 'school.org.campus', '校区', 'school/org/campus', 'school/org/Campus', 'iconfont icon-weizhi', 20, 'school.org.campus'),
        ('admin', 'school.org', 'school.org.department', '学院与系部', 'school/org/department', 'school/org/Department', 'iconfont icon-zu', 30, 'school.org.department'),
        ('admin', null, 'school.academic', '教务基础', 'school/academic', null, 'iconfont icon-neirongxiezuo', 30, 'school.academic'),
        ('admin', 'school.academic', 'school.academic.major', '专业', 'school/academic/major', 'school/academic/Major', 'iconfont icon-neirongxiezuo', 10, 'school.academic.major'),
        ('admin', 'school.academic', 'school.academic.grade', '年级', 'school/academic/grade', 'school/academic/Grade', 'iconfont icon-paixu', 20, 'school.academic.grade'),
        ('admin', 'school.academic', 'school.academic.class', '行政班', 'school/academic/class', 'school/academic/Class', 'iconfont icon-zu', 30, 'school.academic.class'),
        ('admin', 'school.academic', 'school.academic.term', '学期', 'school/academic/term', 'school/academic/Term', 'iconfont icon-shizhong', 40, 'school.academic.term'),
        ('admin', 'school.academic', 'school.academic.course', '课程', 'school/academic/course', 'school/academic/Course', 'iconfont icon-neirongxiezuo', 50, 'school.academic.course'),
        ('admin', 'school.academic', 'school.academic.classroom', '教室', 'school/academic/classroom', 'school/academic/Classroom', 'iconfont icon-weizhi-i', 60, 'school.academic.classroom'),
        ('admin', null, 'school.people', '师生档案', 'school/people', null, 'iconfont icon-yonghurenwu', 40, 'school.people'),
        ('admin', 'school.people', 'school.people.teacher', '教师', 'school/people/teacher', 'school/people/Teacher', 'iconfont icon-yonghu', 10, 'school.people.teacher'),
        ('admin', 'school.people', 'school.people.student', '学生', 'school/people/student', 'school/people/Student', 'iconfont icon-yonghu1', 20, 'school.people.student'),
        ('admin', null, 'school.teaching', '教学运行', 'school/teaching', null, 'iconfont icon-renwu', 50, 'school.teaching'),
        ('admin', 'school.teaching', 'school.teaching.offering', '开课计划', 'school/teaching/offering', 'school/teaching/Offering', 'iconfont icon-neirongxiezuo', 10, 'school.teaching.offering'),
        ('admin', 'school.teaching', 'school.teaching.class', '教学班', 'school/teaching/class', 'school/teaching/TeachingClass', 'iconfont icon-zu', 20, 'school.teaching.class'),
        ('admin', 'school.teaching', 'school.teaching.schedule', '排课', 'school/teaching/schedule', 'school/teaching/Schedule', 'iconfont icon-shizhong', 30, 'school.teaching.schedule'),
        ('admin', 'school.teaching', 'school.teaching.enrollment', '选课', 'school/teaching/enrollment', 'school/teaching/Enrollment', 'iconfont icon-cc-yes', 40, 'school.teaching.enrollment'),
        ('extjs', null, 'school.home', '学校首页', 'school/home', 'school/Home', 'iconfont icon-zhuye', 10, 'school.home'),
        ('extjs', null, 'school.org', '学校组织', 'school/org', null, 'iconfont icon-zu', 20, 'school.org'),
        ('extjs', 'school.org', 'school.org.school', '学校', 'school/org/school', 'school/org/School', 'iconfont icon-zhuye', 10, 'school.org.school'),
        ('extjs', 'school.org', 'school.org.campus', '校区', 'school/org/campus', 'school/org/Campus', 'iconfont icon-weizhi', 20, 'school.org.campus'),
        ('extjs', 'school.org', 'school.org.department', '学院与系部', 'school/org/department', 'school/org/Department', 'iconfont icon-zu', 30, 'school.org.department'),
        ('extjs', null, 'school.academic', '教务基础', 'school/academic', null, 'iconfont icon-neirongxiezuo', 30, 'school.academic'),
        ('extjs', 'school.academic', 'school.academic.major', '专业', 'school/academic/major', 'school/academic/Major', 'iconfont icon-neirongxiezuo', 10, 'school.academic.major'),
        ('extjs', 'school.academic', 'school.academic.grade', '年级', 'school/academic/grade', 'school/academic/Grade', 'iconfont icon-paixu', 20, 'school.academic.grade'),
        ('extjs', 'school.academic', 'school.academic.class', '行政班', 'school/academic/class', 'school/academic/Class', 'iconfont icon-zu', 30, 'school.academic.class'),
        ('extjs', 'school.academic', 'school.academic.term', '学期', 'school/academic/term', 'school/academic/Term', 'iconfont icon-shizhong', 40, 'school.academic.term'),
        ('extjs', 'school.academic', 'school.academic.course', '课程', 'school/academic/course', 'school/academic/Course', 'iconfont icon-neirongxiezuo', 50, 'school.academic.course'),
        ('extjs', 'school.academic', 'school.academic.classroom', '教室', 'school/academic/classroom', 'school/academic/Classroom', 'iconfont icon-weizhi-i', 60, 'school.academic.classroom'),
        ('extjs', null, 'school.people', '师生档案', 'school/people', null, 'iconfont icon-yonghurenwu', 40, 'school.people'),
        ('extjs', 'school.people', 'school.people.teacher', '教师', 'school/people/teacher', 'school/people/Teacher', 'iconfont icon-yonghu', 10, 'school.people.teacher'),
        ('extjs', 'school.people', 'school.people.student', '学生', 'school/people/student', 'school/people/Student', 'iconfont icon-yonghu1', 20, 'school.people.student'),
        ('extjs', null, 'school.teaching', '教学运行', 'school/teaching', null, 'iconfont icon-renwu', 50, 'school.teaching'),
        ('extjs', 'school.teaching', 'school.teaching.offering', '开课计划', 'school/teaching/offering', 'school/teaching/Offering', 'iconfont icon-neirongxiezuo', 10, 'school.teaching.offering'),
        ('extjs', 'school.teaching', 'school.teaching.class', '教学班', 'school/teaching/class', 'school/teaching/TeachingClass', 'iconfont icon-zu', 20, 'school.teaching.class'),
        ('extjs', 'school.teaching', 'school.teaching.schedule', '排课', 'school/teaching/schedule', 'school/teaching/Schedule', 'iconfont icon-shizhong', 30, 'school.teaching.schedule'),
        ('extjs', 'school.teaching', 'school.teaching.enrollment', '选课', 'school/teaching/enrollment', 'school/teaching/Enrollment', 'iconfont icon-cc-yes', 40, 'school.teaching.enrollment')
), resolved as (
    select d.*,
           md5('aster.menu.' || d.system_code || '.' || d.code)::uuid as id,
           case when d.parent_code is null then null else md5('aster.menu.' || d.system_code || '.' || d.parent_code)::uuid end as parent_id
    from menu_data d
)
insert into sys_menu(id, parent_id, system_code, business_system_code, code, permission_code, name, route, component, icon, sort, visible, enabled, created_at)
select id, parent_id, system_code, 'school', code, permission_code, name, route, component, icon, sort, true, true, now()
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
    visible = excluded.visible,
    enabled = excluded.enabled,
    updated_at = now();

-- 把第一阶段已经同步出的粗粒度 school.manage API 权限迁移为页面业务权限。
update sys_api_action set permission_code = 'school.org.school', updated_at = now() where url like '/api/v1/admin/school/org/schools%' and (permission_code is null or permission_code = 'school.manage');
update sys_api_action set permission_code = 'school.org.campus', updated_at = now() where url like '/api/v1/admin/school/org/campuses%' and (permission_code is null or permission_code = 'school.manage');
update sys_api_action set permission_code = 'school.org.department', updated_at = now() where url like '/api/v1/admin/school/org/departments%' and (permission_code is null or permission_code = 'school.manage');
update sys_api_action set permission_code = 'school.academic.major', updated_at = now() where url like '/api/v1/admin/school/academic/majors%' and (permission_code is null or permission_code = 'school.manage');
update sys_api_action set permission_code = 'school.academic.grade', updated_at = now() where url like '/api/v1/admin/school/academic/grades%' and (permission_code is null or permission_code = 'school.manage');
update sys_api_action set permission_code = 'school.academic.class', updated_at = now() where url like '/api/v1/admin/school/academic/classes%' and (permission_code is null or permission_code = 'school.manage');
update sys_api_action set permission_code = 'school.academic.term', updated_at = now() where url like '/api/v1/admin/school/academic/terms%' and (permission_code is null or permission_code = 'school.manage');
update sys_api_action set permission_code = 'school.academic.course', updated_at = now() where url like '/api/v1/admin/school/academic/courses%' and (permission_code is null or permission_code = 'school.manage');
update sys_api_action set permission_code = 'school.academic.classroom', updated_at = now() where url like '/api/v1/admin/school/academic/classrooms%' and (permission_code is null or permission_code = 'school.manage');
update sys_api_action set permission_code = 'school.people.teacher', updated_at = now() where url like '/api/v1/admin/school/people/teachers%' and (permission_code is null or permission_code = 'school.manage');
update sys_api_action set permission_code = 'school.people.student', updated_at = now() where url like '/api/v1/admin/school/people/students%' and (permission_code is null or permission_code = 'school.manage');

