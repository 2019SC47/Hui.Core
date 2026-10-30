-- 133_school_attendance_change_log.sql: 考勤更正与撤销审计流水

create table if not exists school_attendance_change_log (
    id uuid primary key,
    session_id uuid not null,
    student_id uuid not null,
    action varchar(16) not null,
    old_status varchar(20) not null,
    new_status varchar(20) not null,
    old_remark varchar(300) null,
    new_remark varchar(300) null,
    reason varchar(500) not null,
    changed_by_teacher_id uuid not null,
    changed_at timestamptz not null
);

create index if not exists ix_school_attendance_change_log_session
    on school_attendance_change_log (session_id, changed_at desc);

create index if not exists ix_school_attendance_change_log_student
    on school_attendance_change_log (student_id, changed_at desc);
