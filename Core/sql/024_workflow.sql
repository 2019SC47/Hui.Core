create table if not exists wf_model (
    id uuid primary key,
    model_code varchar(64) not null,
    model_name varchar(128) not null,
    category varchar(32) not null,
    ref_form_code varchar(64),
    version varchar(32) not null,
    is_published boolean not null default false,
    is_active boolean not null default true,
    graph_data text not null,
    published_graph_data text,
    global_config text,
    published_global_config text,
    created_by uuid,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    published_at timestamptz
);

create unique index if not exists ux_wf_model_code on wf_model (model_code);
create index if not exists ix_wf_model_category on wf_model (category, is_active);

create table if not exists wf_instance (
    id uuid primary key,
    instance_no varchar(64) not null,
    model_id uuid not null,
    model_version varchar(32) not null,
    graph_snapshot text not null,
    variables text,
    biz_type varchar(64) not null,
    biz_id varchar(128) not null,
    title varchar(256) not null,
    category varchar(32) not null,
    priority varchar(16) not null default 'normal',
    starter_id uuid not null,
    current_node_id varchar(128),
    current_node_name varchar(128),
    status varchar(16) not null,
    created_at timestamptz not null,
    completed_at timestamptz
);

create unique index if not exists ux_wf_instance_no on wf_instance (instance_no);
create index if not exists ix_wf_instance_biz on wf_instance (biz_type, biz_id);
create index if not exists ix_wf_instance_starter on wf_instance (starter_id, created_at desc);
create index if not exists ix_wf_instance_status on wf_instance (status, created_at desc);

create table if not exists wf_task (
    id uuid primary key,
    instance_id uuid not null,
    node_id varchar(128) not null,
    task_name varchar(128) not null,
    assignee_type varchar(16) not null,
    assignee_id varchar(128) not null,
    operator_id uuid,
    status varchar(16) not null,
    action varchar(16),
    comment varchar(1000),
    field_permissions text,
    created_at timestamptz not null,
    handled_at timestamptz
);

create index if not exists ix_wf_task_instance on wf_task (instance_id, created_at);
create index if not exists ix_wf_task_pending on wf_task (status, assignee_type, assignee_id, created_at desc);
create index if not exists ix_wf_task_operator on wf_task (operator_id, handled_at desc);

