create table if not exists sys_job (
    id uuid primary key,
    code varchar(64) not null,
    name varchar(128) not null,
    job_class varchar(512) not null,
    cron varchar(128) not null,
    args text null,
    enabled boolean not null default true,
    last_run_at timestamptz null,
    next_run_at timestamptz null,
    created_by uuid null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null,
    constraint uk_sys_job_code unique (code)
);

create table if not exists sys_job_log (
    id uuid primary key,
    job_id uuid not null,
    fire_id varchar(128) not null,
    started_at timestamptz not null,
    finished_at timestamptz null,
    duration_ms bigint null,
    success boolean not null,
    message text null
);

create index if not exists ix_sys_job_log_job on sys_job_log (job_id, started_at desc);
