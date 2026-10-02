create table school_award_discipline (
    id uuid primary key,
    school_id uuid not null,
    student_id uuid not null,
    record_type varchar(20) not null check(record_type in ('AWARD','DISCIPLINE')),
    code varchar(50) not null check(length(trim(code))>0),
    title varchar(200) not null check(length(trim(title))>0),
    reason varchar(1000) not null check(length(trim(reason))>0),
    effective_date date not null,
    status varchar(20) not null default 'DRAFT' check(status in ('DRAFT','PUBLISHED','REVOKED','CANCELLED')),
    revision integer not null default 0 check(revision>=0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null,
    published_at timestamptz null,
    revoked_at timestamptz null,
    check((status in ('PUBLISHED','REVOKED'))=(published_at is not null)),
    check((status='REVOKED')=(revoked_at is not null))
);
create index ix_school_award_discipline_student on school_award_discipline(school_id,student_id,published_at desc,id desc);
create index ix_school_award_discipline_admin on school_award_discipline(school_id,status,created_at desc,id desc);

create table school_award_discipline_action (
    id uuid primary key,
    school_id uuid not null,
    record_id uuid not null,
    action_type varchar(20) not null check(action_type in ('CREATE','EDIT','PUBLISH','REVOKE','CANCEL')),
    command_id uuid null,
    expected_revision integer not null check(expected_revision>=-1),
    revision integer not null check(revision>=0),
    status varchar(20) not null check(status in ('DRAFT','PUBLISHED','REVOKED','CANCELLED')),
    reason varchar(1000) null,
    snapshot text not null,
    operator_id uuid not null,
    created_at timestamptz not null,
    check((action_type in ('PUBLISH','REVOKE','CANCEL'))=(command_id is not null)),
    check(action_type not in ('REVOKE','CANCEL') or (reason is not null and length(trim(reason))>0)),
    check(revision=expected_revision+1),
    constraint uk_school_award_discipline_action_revision unique(record_id,revision)
);
create unique index uk_school_award_discipline_command on school_award_discipline_action(record_id,command_id) where command_id is not null;
create index ix_school_award_discipline_action_scope on school_award_discipline_action(school_id,record_id,revision desc);
