create table if not exists mes_work_order (
    id uuid primary key,
    org_id uuid not null,
    order_no varchar(50) not null check (length(trim(order_no)) > 0),
    material_id uuid not null,
    material_code varchar(50) not null,
    material_name varchar(200) not null,
    specification varchar(300),
    base_uom_id uuid not null,
    planned_qty numeric(18,4) not null check (planned_qty > 0),
    revision integer not null check (revision > 0),
    status varchar(20) not null check (status = 'draft'),
    note varchar(500),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_mes_work_order_no unique (org_id, order_no)
);
create index if not exists ix_mes_work_order_org_updated on mes_work_order (org_id, updated_at desc, id);

create table if not exists mes_operation_task (
    id uuid primary key,
    org_id uuid not null,
    work_order_id uuid not null,
    operation_no varchar(50) not null check (length(trim(operation_no)) > 0),
    operation_name varchar(100) not null check (length(trim(operation_name)) > 0),
    sequence integer not null check (sequence > 0),
    assignee_user_id uuid not null,
    revision integer not null check (revision > 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_mes_operation_task_order unique (work_order_id)
);
create index if not exists ix_mes_operation_task_assignee on mes_operation_task (org_id, assignee_user_id, id);

create table if not exists mes_report_draft (
    id uuid primary key,
    org_id uuid not null,
    task_id uuid not null,
    good_qty numeric(18,4) not null check (good_qty >= 0),
    scrap_qty numeric(18,4) not null check (scrap_qty >= 0),
    rework_qty numeric(18,4) not null check (rework_qty >= 0),
    note varchar(500),
    revision integer not null check (revision > 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_mes_report_draft_task unique (task_id)
);

create table if not exists mes_command (
    id uuid primary key,
    org_id uuid not null,
    command_id uuid not null,
    work_order_id uuid not null,
    task_id uuid,
    action varchar(20) not null check (action in ('create', 'update', 'report')),
    order_revision integer not null check (order_revision > 0),
    report_revision integer check (report_revision is null or report_revision > 0),
    content_hash varchar(64) not null,
    created_by uuid not null,
    created_at timestamptz not null,
    constraint uk_mes_command unique (org_id, command_id)
);
