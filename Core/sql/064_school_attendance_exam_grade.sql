create table if not exists school_class_session (
    id uuid primary key,
    school_id uuid not null,
    term_id uuid not null,
    teaching_class_id uuid not null,
    schedule_id uuid null,
    session_date date not null,
    teacher_id uuid not null,
    classroom_id uuid not null,
    start_section integer not null,
    end_section integer not null,
    status varchar(20) not null default 'SCHEDULED',
    source_type varchar(20) not null default 'SCHEDULE',
    topic varchar(200) null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_class_session unique (teaching_class_id, session_date, start_section, end_section)
);
create index if not exists ix_school_class_session_scope
    on school_class_session (school_id, term_id, session_date, teaching_class_id, status);

create table if not exists school_attendance_record (
    id uuid primary key,
    school_id uuid not null,
    session_id uuid not null,
    student_id uuid not null,
    status varchar(20) not null default 'NORMAL',
    remark varchar(300) null,
    recorded_by_teacher_id uuid null,
    recorded_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_attendance_record unique (session_id, student_id)
);
create index if not exists ix_school_attendance_record_student
    on school_attendance_record (school_id, student_id, status, session_id);

create table if not exists school_leave_request (
    id uuid primary key,
    school_id uuid not null,
    student_id uuid not null,
    leave_type varchar(30) not null,
    start_date date not null,
    end_date date not null,
    reason varchar(1000) not null,
    status varchar(20) not null default 'PENDING',
    applied_at timestamptz not null,
    reviewed_at timestamptz null,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create index if not exists ix_school_leave_request_scope
    on school_leave_request (school_id, student_id, status, start_date, end_date);

create table if not exists school_leave_approval (
    id uuid primary key,
    leave_request_id uuid not null,
    step_no integer not null,
    reviewer_teacher_id uuid not null,
    decision varchar(20) not null,
    comment varchar(500) null,
    acted_at timestamptz not null,
    constraint uk_school_leave_approval_step unique (leave_request_id, step_no)
);
create index if not exists ix_school_leave_approval_request
    on school_leave_approval (leave_request_id, acted_at);

create table if not exists school_exam (
    id uuid primary key,
    school_id uuid not null,
    term_id uuid not null,
    teaching_class_id uuid not null,
    name varchar(150) not null,
    exam_type varchar(30) not null,
    start_time timestamptz not null,
    end_time timestamptz not null,
    classroom_id uuid null,
    invigilator_teacher_id uuid null,
    max_score numeric(8,2) not null default 100,
    status varchar(20) not null default 'DRAFT',
    created_at timestamptz not null,
    updated_at timestamptz null
);
create index if not exists ix_school_exam_scope
    on school_exam (school_id, term_id, teaching_class_id, exam_type, status);

create table if not exists school_exam_score (
    id uuid primary key,
    exam_id uuid not null,
    student_id uuid not null,
    score numeric(8,2) not null,
    remark varchar(300) null,
    updated_at timestamptz null,
    created_at timestamptz not null,
    constraint uk_school_exam_score unique (exam_id, student_id)
);

create table if not exists school_grade_scheme (
    id uuid primary key,
    school_id uuid not null,
    teaching_class_id uuid not null,
    usual_weight numeric(5,2) not null default 30,
    midterm_weight numeric(5,2) not null default 20,
    final_weight numeric(5,2) not null default 50,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_grade_scheme_class unique (teaching_class_id)
);

create table if not exists school_course_grade (
    id uuid primary key,
    school_id uuid not null,
    term_id uuid not null,
    teaching_class_id uuid not null,
    student_id uuid not null,
    usual_score numeric(8,2) not null default 0,
    midterm_score numeric(8,2) not null default 0,
    final_score numeric(8,2) not null default 0,
    total_score numeric(8,2) not null default 0,
    grade_point numeric(6,2) null,
    status varchar(20) not null default 'DRAFT',
    submitted_at timestamptz null,
    published_at timestamptz null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_course_grade unique (teaching_class_id, student_id)
);
create index if not exists ix_school_course_grade_scope
    on school_course_grade (school_id, term_id, teaching_class_id, status);

create table if not exists school_grade_change_log (
    id uuid primary key,
    grade_id uuid not null,
    old_usual_score numeric(8,2) not null,
    old_midterm_score numeric(8,2) not null,
    old_final_score numeric(8,2) not null,
    old_total_score numeric(8,2) not null,
    new_usual_score numeric(8,2) not null,
    new_midterm_score numeric(8,2) not null,
    new_final_score numeric(8,2) not null,
    new_total_score numeric(8,2) not null,
    reason varchar(500) not null,
    changed_by_teacher_id uuid not null,
    changed_at timestamptz not null
);
create index if not exists ix_school_grade_change_log_grade
    on school_grade_change_log (grade_id, changed_at desc);

with menu_data(system_code, parent_code, code, name, route, component, icon, sort, permission_code) as (
    values
        ('admin', 'school.teaching', 'school.teaching.session', '实际课次', 'school/teaching/session', 'school/teaching/Session', 'iconfont icon-shizhong', 50, 'school.teaching.session'),
        ('admin', 'school.teaching', 'school.teaching.attendance', '考勤', 'school/teaching/attendance', 'school/teaching/Attendance', 'iconfont icon-cc-yes', 60, 'school.teaching.attendance'),
        ('admin', 'school.teaching', 'school.teaching.exam', '考试', 'school/teaching/exam', 'school/teaching/Exam', 'iconfont icon-neirongxiezuo', 70, 'school.teaching.exam'),
        ('admin', 'school.teaching', 'school.teaching.grade', '成绩', 'school/teaching/grade', 'school/teaching/Grade', 'iconfont icon-paixu', 80, 'school.teaching.grade'),
        ('admin', 'school.student', 'school.student.leave', '学生请假', 'school/student/leave', 'school/student/Leave', 'iconfont icon-renwu', 20, 'school.student.leave'),
        ('extjs', 'school.teaching', 'school.teaching.session', '实际课次', 'school/teaching/session', 'school/teaching/Session', 'iconfont icon-shizhong', 50, 'school.teaching.session'),
        ('extjs', 'school.teaching', 'school.teaching.attendance', '考勤', 'school/teaching/attendance', 'school/teaching/Attendance', 'iconfont icon-cc-yes', 60, 'school.teaching.attendance'),
        ('extjs', 'school.teaching', 'school.teaching.exam', '考试', 'school/teaching/exam', 'school/teaching/Exam', 'iconfont icon-neirongxiezuo', 70, 'school.teaching.exam'),
        ('extjs', 'school.teaching', 'school.teaching.grade', '成绩', 'school/teaching/grade', 'school/teaching/Grade', 'iconfont icon-paixu', 80, 'school.teaching.grade'),
        ('extjs', 'school.student', 'school.student.leave', '学生请假', 'school/student/leave', 'school/student/Leave', 'iconfont icon-renwu', 20, 'school.student.leave')
), resolved as (
    select d.*,
           md5('aster.menu.' || d.system_code || '.' || d.code)::uuid as id,
           md5('aster.menu.' || d.system_code || '.' || d.parent_code)::uuid as parent_id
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

