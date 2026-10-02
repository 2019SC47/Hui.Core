create table if not exists school_aid_program (
    id uuid primary key, school_id uuid not null, term_id uuid not null,
    code varchar(50) not null, name varchar(150) not null, description varchar(2000) not null,
    quota integer not null check (quota > 0), awarded_count integer not null default 0,
    total_budget numeric(20,2) not null, awarded_amount numeric(20,2) not null default 0,
    amount_per_person numeric(20,2) not null, starts_at timestamptz not null, ends_at timestamptz not null,
    status varchar(20) not null default 'DRAFT' check (status in ('DRAFT','OPEN','CLOSED')),
    revision integer not null default 0 check (revision >= 0), created_by uuid not null,
    created_at timestamptz not null, updated_at timestamptz null,
    constraint uk_school_aid_program_code unique (school_id, term_id, code),
    constraint ck_school_aid_program_capacity check (awarded_count >= 0 and awarded_count <= quota
        and amount_per_person > 0 and total_budget >= amount_per_person
        and awarded_amount >= 0 and awarded_amount <= total_budget and starts_at < ends_at)
);
create index if not exists ix_school_aid_program_school on school_aid_program (school_id, status, id desc);
create table if not exists school_aid_application (
    id uuid primary key, school_id uuid not null, program_id uuid not null, student_id uuid not null,
    reason varchar(1000) not null,
    status varchar(20) not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED','CANCELLED')),
    revision integer not null default 0 check (revision >= 0), awarded_amount numeric(20,2) not null default 0,
    created_by uuid not null, created_at timestamptz not null, reviewed_at timestamptz null,
    constraint uk_school_aid_application_student unique (program_id, student_id),
    constraint ck_school_aid_application_amount check ((status = 'APPROVED' and awarded_amount > 0)
        or (status <> 'APPROVED' and awarded_amount = 0))
);
create index if not exists ix_school_aid_application_program on school_aid_application (school_id, program_id, status, id desc);
create index if not exists ix_school_aid_application_student on school_aid_application (school_id, student_id, id desc);
create table if not exists school_aid_program_action (
    id uuid primary key, school_id uuid not null, program_id uuid not null, command_id uuid not null,
    action_type varchar(20) not null check (action_type in ('PUBLISH','CLOSE')),
    expected_revision integer not null check (expected_revision >= 0), revision integer not null,
    status varchar(20) not null check (status in ('OPEN','CLOSED')), reason varchar(1000) null,
    operator_id uuid not null, created_at timestamptz not null,
    constraint uk_school_aid_program_command unique (program_id, command_id),
    constraint uk_school_aid_program_revision unique (program_id, revision),
    constraint ck_school_aid_program_action_revision check (revision = expected_revision + 1)
);
create table if not exists school_aid_application_action (
    id uuid primary key, school_id uuid not null, application_id uuid not null, command_id uuid not null,
    action_type varchar(20) not null check (action_type in ('APPROVE','REJECT','CANCEL')),
    expected_revision integer not null check (expected_revision >= 0), revision integer not null,
    status varchar(20) not null check (status in ('APPROVED','REJECTED','CANCELLED')),
    awarded_amount numeric(20,2) not null default 0, reason varchar(1000) null,
    operator_id uuid not null, created_at timestamptz not null,
    constraint uk_school_aid_application_command unique (application_id, command_id),
    constraint uk_school_aid_application_revision unique (application_id, revision),
    constraint ck_school_aid_application_action_revision check (revision = expected_revision + 1)
);
