create table if not exists draw_sheet (
    id uuid primary key,
    org_id uuid not null,
    material_id uuid not null,
    drawing_no varchar(50) not null check (length(trim(drawing_no)) > 0),
    material_code varchar(50) not null,
    material_name varchar(200) not null,
    specification varchar(300),
    revision integer not null check (revision > 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_draw_sheet_no unique (org_id, material_id, drawing_no)
);
create index if not exists ix_draw_sheet_org_updated on draw_sheet (org_id, updated_at desc, id);

create table if not exists draw_revision (
    id uuid primary key,
    org_id uuid not null,
    sheet_id uuid not null,
    revision_no integer not null check (revision_no > 0),
    status varchar(20) not null check (status in ('draft', 'history')),
    note varchar(500),
    created_by uuid not null,
    created_at timestamptz not null,
    constraint uk_draw_revision_no unique (sheet_id, revision_no)
);
create unique index if not exists uk_draw_revision_draft on draw_revision (sheet_id) where status = 'draft';
create index if not exists ix_draw_revision_sheet on draw_revision (org_id, sheet_id, revision_no desc);

create table if not exists draw_attachment (
    id uuid primary key,
    org_id uuid not null,
    revision_id uuid not null,
    file_id uuid not null,
    file_name varchar(500) not null,
    file_size bigint not null check (file_size >= 0),
    sort_order integer not null check (sort_order >= 0),
    constraint uk_draw_attachment_file unique (revision_id, file_id),
    constraint uk_draw_attachment_sort unique (revision_id, sort_order)
);
create index if not exists ix_draw_attachment_revision on draw_attachment (revision_id, sort_order);

create table if not exists draw_command (
    id uuid primary key,
    org_id uuid not null,
    command_id uuid not null,
    sheet_id uuid not null,
    action varchar(20) not null check (action in ('create', 'update', 'revise')),
    sheet_revision integer not null check (sheet_revision > 0),
    revision_no integer not null check (revision_no > 0),
    content_hash varchar(64) not null,
    created_by uuid not null,
    created_at timestamptz not null,
    constraint uk_draw_command unique (org_id, command_id)
);
