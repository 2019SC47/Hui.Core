-- School 培养方案与毕业资格审查。审查只读取已发布成绩并冻结当次输入快照。
create table school_training_plan (
    id uuid primary key,
    school_id uuid not null,
    major_id uuid not null,
    grade_id uuid not null,
    version_no integer not null,
    required_credits numeric(8,2) not null,
    pass_score numeric(8,2) not null,
    status varchar(20) not null default 'DRAFT',
    revision integer not null default 0,
    publish_command_id uuid null,
    published_by uuid null,
    published_at timestamptz null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    unique(school_id, major_id, grade_id, version_no)
);
create unique index uk_school_training_plan_publish_command
    on school_training_plan(school_id, publish_command_id) where publish_command_id is not null;
create index ix_school_training_plan_scope on school_training_plan(school_id, major_id, grade_id, status, version_no desc);

create table school_training_plan_item (
    id uuid primary key,
    plan_id uuid not null,
    line_no integer not null,
    course_id uuid not null,
    required boolean not null default true,
    min_credits numeric(8,2) not null,
    unique(plan_id, line_no),
    unique(plan_id, course_id)
);
create index ix_school_training_plan_item_course on school_training_plan_item(course_id, plan_id);

create table school_graduation_check (
    id uuid primary key,
    school_id uuid not null,
    student_id uuid not null,
    training_plan_id uuid not null,
    command_id uuid not null,
    input_snapshot jsonb not null,
    rule_version varchar(32) not null,
    result varchar(20) not null,
    issues jsonb not null,
    checked_by uuid not null,
    checked_at timestamptz not null,
    unique(school_id, command_id, student_id)
);
create index ix_school_graduation_check_student on school_graduation_check(school_id, student_id, checked_at desc);
create index ix_school_graduation_check_plan on school_graduation_check(school_id, training_plan_id, result, checked_at desc);
