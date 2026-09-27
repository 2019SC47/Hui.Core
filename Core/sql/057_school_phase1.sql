create table if not exists school_school (
    id uuid primary key,
    code varchar(40) not null,
    name varchar(150) not null,
    short_name varchar(100) null,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_school_code unique (code)
);

create table if not exists school_campus (
    id uuid primary key,
    school_id uuid not null,
    code varchar(40) not null,
    name varchar(150) not null,
    address varchar(300) null,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_campus_code unique (school_id, code)
);
create index if not exists ix_school_campus_school on school_campus (school_id, enabled);

create table if not exists school_department (
    id uuid primary key,
    school_id uuid not null,
    parent_id uuid null,
    code varchar(40) not null,
    name varchar(150) not null,
    department_type varchar(20) not null default 'COLLEGE',
    sort integer not null default 0,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_department_code unique (school_id, code)
);
create index if not exists ix_school_department_school on school_department (school_id, parent_id, sort);

create table if not exists school_major (
    id uuid primary key,
    school_id uuid not null,
    department_id uuid not null,
    code varchar(40) not null,
    name varchar(150) not null,
    education_level varchar(30) not null default 'UNDERGRADUATE',
    duration_years integer not null default 4,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_major_code unique (school_id, code)
);
create index if not exists ix_school_major_department on school_major (department_id, enabled);

create table if not exists school_grade (
    id uuid primary key,
    school_id uuid not null,
    code varchar(40) not null,
    name varchar(100) not null,
    entry_year integer not null,
    graduation_year integer null,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_grade_code unique (school_id, code)
);
create index if not exists ix_school_grade_school_year on school_grade (school_id, entry_year desc);

create table if not exists school_teacher (
    id uuid primary key,
    school_id uuid not null,
    department_id uuid not null,
    employee_no varchar(40) not null,
    name varchar(100) not null,
    gender varchar(16) null,
    title varchar(100) null,
    phone varchar(40) null,
    email varchar(150) null,
    status varchar(20) not null default 'ACTIVE',
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_teacher_no unique (school_id, employee_no)
);
create index if not exists ix_school_teacher_department on school_teacher (department_id, enabled);

create table if not exists school_class (
    id uuid primary key,
    school_id uuid not null,
    department_id uuid not null,
    major_id uuid not null,
    grade_id uuid not null,
    advisor_teacher_id uuid null,
    code varchar(40) not null,
    name varchar(150) not null,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_class_code unique (school_id, code)
);
create index if not exists ix_school_class_scope on school_class (school_id, department_id, major_id, grade_id);

create table if not exists school_student (
    id uuid primary key,
    school_id uuid not null,
    department_id uuid not null,
    major_id uuid not null,
    grade_id uuid not null,
    class_id uuid not null,
    student_no varchar(40) not null,
    name varchar(100) not null,
    gender varchar(16) null,
    enrollment_year integer not null,
    enrollment_date date null,
    graduation_date date null,
    status varchar(20) not null default 'ACTIVE',
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_student_no unique (school_id, student_no)
);
create index if not exists ix_school_student_class on school_student (class_id, enabled);
create index if not exists ix_school_student_scope on school_student (school_id, department_id, major_id, grade_id);

create table if not exists school_term (
    id uuid primary key,
    school_id uuid not null,
    academic_year varchar(20) not null,
    semester smallint not null,
    name varchar(100) not null,
    start_date date not null,
    end_date date not null,
    is_current boolean not null default false,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_term unique (school_id, academic_year, semester)
);
create index if not exists ix_school_term_current on school_term (school_id, is_current, enabled);
create unique index if not exists uq_school_term_current on school_term (school_id) where is_current;

create table if not exists school_course (
    id uuid primary key,
    school_id uuid not null,
    department_id uuid null,
    code varchar(40) not null,
    name varchar(150) not null,
    credits numeric(5,2) not null default 0,
    total_hours integer not null default 0,
    course_type varchar(30) not null default 'REQUIRED',
    assessment_method varchar(30) not null default 'EXAM',
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_course_code unique (school_id, code)
);
create index if not exists ix_school_course_department on school_course (department_id, enabled);

create table if not exists school_classroom (
    id uuid primary key,
    school_id uuid not null,
    campus_id uuid not null,
    building_name varchar(100) not null,
    room_no varchar(50) not null,
    name varchar(150) not null,
    capacity integer not null default 0,
    classroom_type varchar(30) null,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_classroom_room unique (campus_id, building_name, room_no)
);
create index if not exists ix_school_classroom_school on school_classroom (school_id, campus_id, enabled);
