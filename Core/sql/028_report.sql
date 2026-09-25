create table if not exists sys_report (
    id uuid primary key,
    reporter_user_id uuid not null,
    target_type varchar(64) not null,
    target_id uuid not null,
    reason varchar(500) not null,
    status smallint not null default 0,
    result varchar(500) null,
    handled_by uuid null,
    handled_at timestamptz null,
    created_at timestamptz not null
);

create index if not exists ix_sys_report_status_time
    on sys_report (status, created_at desc);
create index if not exists ix_sys_report_target
    on sys_report (target_type, target_id);
create index if not exists ix_sys_report_reporter
    on sys_report (reporter_user_id, created_at desc);
