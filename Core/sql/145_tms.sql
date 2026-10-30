create table if not exists tms_consignment (
    id uuid primary key,
    org_id uuid not null,
    consignment_no varchar(50) not null check (length(trim(consignment_no)) > 0),
    delivery_id uuid not null,
    delivery_no varchar(50) not null,
    delivery_status varchar(30) not null,
    carrier_name varchar(100),
    note varchar(500),
    revision integer not null check (revision > 0),
    track_guard integer not null check (track_guard >= 0),
    status varchar(20) not null check (status = 'draft'),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_tms_consignment_no unique (org_id, consignment_no),
    constraint uk_tms_consignment_delivery unique (org_id, delivery_id)
);
create index if not exists ix_tms_consignment_org_updated on tms_consignment (org_id, updated_at desc, id);

create table if not exists tms_track_event (
    id uuid primary key,
    org_id uuid not null,
    consignment_id uuid not null,
    occurred_at timestamptz not null,
    place varchar(200) not null check (length(trim(place)) > 0),
    event_code varchar(20) not null check (event_code in ('departed', 'arrived', 'exception', 'note')),
    note varchar(500),
    created_by uuid not null,
    created_at timestamptz not null,
    constraint uk_tms_track_event unique (consignment_id, occurred_at, event_code)
);
create index if not exists ix_tms_track_event_order on tms_track_event (consignment_id, occurred_at, id);

create table if not exists tms_pod (
    id uuid primary key,
    org_id uuid not null,
    consignment_id uuid not null,
    file_id uuid not null,
    file_name varchar(500) not null,
    file_size bigint not null check (file_size >= 0),
    sort_order integer not null check (sort_order >= 0),
    constraint uk_tms_pod_file unique (consignment_id, file_id),
    constraint uk_tms_pod_sort unique (consignment_id, sort_order)
);

create table if not exists tms_command (
    id uuid primary key,
    org_id uuid not null,
    command_id uuid not null,
    consignment_id uuid not null,
    action varchar(20) not null check (action in ('create', 'update', 'track', 'pod')),
    consignment_revision integer not null check (consignment_revision > 0),
    track_guard integer check (track_guard is null or track_guard >= 0),
    event_id uuid,
    content_hash varchar(64) not null,
    created_by uuid not null,
    created_at timestamptz not null,
    constraint uk_tms_command unique (org_id, command_id)
);
