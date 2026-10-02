-- Workflow V2 W2 Runtime 第一批。表结构按《Workflow动态表单与流程平台完整方案》§14，
-- 第一批不含 wf_timer / wf_cc（Parallel Gateway / Timer / CC 后续批次引入）。
-- 事件表只追加不更新；轨迹由 wf_event 回放生成。

create table if not exists wf_instance (
    id uuid primary key,
    instance_no varchar(40) not null unique,
    application_id uuid not null,
    application_version_id uuid not null,
    business_system_code varchar(32) not null,
    org_id uuid null,
    biz_type varchar(64) not null,
    biz_id varchar(64) not null,
    title varchar(200) not null,
    priority varchar(16) not null default 'normal',
    starter_id uuid not null,
    status varchar(32) not null default 'running',
    variables jsonb not null default '{}',
    current_summary varchar(500) null,
    command_id uuid null,
    started_at timestamptz not null,
    completed_at timestamptz null,
    cancelled_at timestamptz null
);
create index if not exists ix_wf_instance_application on wf_instance (application_id);
create index if not exists ix_wf_instance_starter on wf_instance (starter_id, started_at);
create unique index if not exists uk_wf_instance_running
    on wf_instance (biz_type, biz_id) where status = 'running';
create unique index if not exists uk_wf_instance_command
    on wf_instance (command_id) where command_id is not null;

create table if not exists wf_execution (
    id uuid primary key,
    instance_id uuid not null,
    parent_execution_id uuid null,
    current_node_id varchar(64) null,
    state varchar(24) not null default 'running',
    branch_key varchar(64) null,
    created_at timestamptz not null,
    completed_at timestamptz null
);
create index if not exists ix_wf_execution_instance on wf_execution (instance_id);

create table if not exists wf_node_instance (
    id uuid primary key,
    instance_id uuid not null,
    execution_id uuid not null,
    node_id varchar(64) not null,
    node_type varchar(32) not null,
    node_name varchar(100) not null,
    sequence integer not null default 1,
    status varchar(24) not null default 'running',
    input_snapshot jsonb null,
    output_snapshot jsonb null,
    entered_at timestamptz not null,
    completed_at timestamptz null
);
create index if not exists ix_wf_node_instance_instance on wf_node_instance (instance_id, sequence);

create table if not exists wf_task (
    id uuid primary key,
    instance_id uuid not null,
    node_instance_id uuid not null,
    task_name varchar(100) not null,
    approval_mode varchar(16) not null default 'any',
    status varchar(24) not null default 'pending',
    field_permissions jsonb null,
    due_at timestamptz null,
    created_at timestamptz not null,
    completed_at timestamptz null
);
create index if not exists ix_wf_task_instance on wf_task (instance_id);
create index if not exists ix_wf_task_status on wf_task (status, created_at);

create table if not exists wf_task_actor (
    id uuid primary key,
    task_id uuid not null,
    user_id uuid not null,
    actor_type varchar(24) not null default 'approver',
    sequence integer not null default 1,
    status varchar(24) not null default 'pending',
    action varchar(24) null,
    comment varchar(1000) null,
    delegated_from uuid null,
    transferred_from uuid null,
    handled_at timestamptz null
);
create index if not exists ix_wf_task_actor_task on wf_task_actor (task_id);
create index if not exists ix_wf_task_actor_user on wf_task_actor (user_id, status);

create table if not exists wf_event (
    id uuid primary key,
    instance_id uuid not null,
    sequence bigserial not null,
    event_type varchar(48) not null,
    node_key varchar(64) null,
    payload jsonb null,
    operator_user_id uuid null,
    occurred_at timestamptz not null
);
create index if not exists ix_wf_event_instance on wf_event (instance_id, sequence);

create table if not exists wf_business_link (
    id uuid primary key,
    biz_type varchar(64) not null,
    biz_id varchar(64) not null,
    purpose varchar(32) not null default 'approval',
    application_id uuid not null,
    application_version_id uuid not null,
    instance_id uuid not null,
    status varchar(24) not null default 'running',
    created_at timestamptz not null,
    completed_at timestamptz null
);
create index if not exists ix_wf_business_link_instance on wf_business_link (instance_id);
create unique index if not exists uk_wf_business_link_running
    on wf_business_link (biz_type, biz_id, purpose) where status = 'running';
