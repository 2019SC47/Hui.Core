-- 系统操作日志。只记录接口操作元数据，不记录请求体。

create table if not exists sys_operation_log (
    id uuid primary key,
    user_id uuid null,
    employee_id uuid null,
    org_id uuid null,
    method varchar(10) not null,
    path varchar(500) not null,
    status_code integer not null,
    success boolean not null,
    duration_ms bigint not null,
    ip varchar(64) null,
    user_agent varchar(500) null,
    trace_id varchar(100) null,
    created_at timestamptz not null
);

create index if not exists ix_sys_operation_log_created on sys_operation_log (created_at desc);
create index if not exists ix_sys_operation_log_user on sys_operation_log (user_id, created_at desc);
create index if not exists ix_sys_operation_log_org on sys_operation_log (org_id, created_at desc);
