alter table school_student add column academic_revision integer not null default 0 check(academic_revision>=0);
create table school_academic_change (
 id uuid primary key, school_id uuid not null, student_id uuid not null,
 change_type varchar(20) not null check(change_type in ('SUSPEND','RESUME','WITHDRAW','TRANSFER')),
 old_status varchar(20) not null, new_status varchar(20) not null,
 old_class_id uuid not null, new_class_id uuid null, student_revision int not null check(student_revision>=0),
 reason varchar(1000) not null, status varchar(20) not null default 'PENDING' check(status in ('PENDING','APPROVED','REJECTED','CANCELLED')),
 revision int not null default 0 check(revision>=0), created_by uuid not null, created_at timestamptz not null,
 review_command_id uuid null unique, reviewed_by uuid null, reviewed_at timestamptz null, review_comment varchar(1000) null,
 check((change_type='TRANSFER')=(new_class_id is not null))
);
create unique index uk_school_academic_change_pending on school_academic_change(student_id) where status='PENDING';
create index ix_school_academic_change_scope on school_academic_change(school_id,student_id,created_at desc);
