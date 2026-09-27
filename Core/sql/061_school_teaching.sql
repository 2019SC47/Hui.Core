create table if not exists school_course_offering (
    id uuid primary key,
    school_id uuid not null,
    term_id uuid not null,
    department_id uuid not null,
    course_id uuid not null,
    code varchar(50) not null,
    name varchar(150) not null,
    capacity integer not null default 0,
    start_week integer not null default 1,
    end_week integer not null default 18,
    enrollment_enabled boolean not null default false,
    status varchar(20) not null default 'DRAFT',
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_course_offering_code unique (school_id, term_id, code)
);
create index if not exists ix_school_course_offering_scope on school_course_offering (school_id, term_id, department_id, course_id, status);

create table if not exists school_teaching_class (
    id uuid primary key,
    school_id uuid not null,
    term_id uuid not null,
    offering_id uuid not null,
    teacher_id uuid not null,
    code varchar(50) not null,
    name varchar(150) not null,
    capacity integer not null default 0,
    status varchar(20) not null default 'ACTIVE',
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_teaching_class_code unique (school_id, term_id, code)
);
create index if not exists ix_school_teaching_class_scope on school_teaching_class (school_id, term_id, offering_id, teacher_id, status);

create table if not exists school_teaching_class_student (
    id uuid primary key,
    teaching_class_id uuid not null,
    student_id uuid not null,
    status varchar(20) not null default 'ACTIVE',
    enrolled_at timestamptz not null,
    dropped_at timestamptz null,
    constraint uk_school_teaching_class_student unique (teaching_class_id, student_id)
);
create index if not exists ix_school_teaching_class_student_student on school_teaching_class_student (student_id, status, teaching_class_id);

create table if not exists school_schedule (
    id uuid primary key,
    school_id uuid not null,
    term_id uuid not null,
    teaching_class_id uuid not null,
    teacher_id uuid not null,
    classroom_id uuid not null,
    day_of_week smallint not null,
    start_section integer not null,
    end_section integer not null,
    start_week integer not null,
    end_week integer not null,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create index if not exists ix_school_schedule_teacher_time on school_schedule (term_id, teacher_id, day_of_week, start_week, end_week, start_section, end_section);
create index if not exists ix_school_schedule_classroom_time on school_schedule (term_id, classroom_id, day_of_week, start_week, end_week, start_section, end_section);
create index if not exists ix_school_schedule_class_time on school_schedule (teaching_class_id, day_of_week, start_week, end_week, start_section, end_section);

