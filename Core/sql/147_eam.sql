create table if not exists eam_equipment (
    id uuid primary key,
    org_id uuid not null,
    code varchar(50) not null check (length(trim(code)) > 0),
    name varchar(200) not null check (length(trim(name)) > 0),
    enabled boolean not null,
    remark varchar(500),
    command_id uuid not null,
    content_hash varchar(64) not null,
    revision integer not null check (revision > 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_eam_equipment_code unique (org_id, code),
    constraint uk_eam_equipment_command unique (org_id, command_id)
);
create index if not exists ix_eam_equipment_org_updated on eam_equipment (org_id, updated_at desc, id);

create table if not exists eam_inspection (
    id uuid primary key,
    org_id uuid not null,
    equipment_id uuid not null,
    equipment_code varchar(50) not null,
    equipment_name varchar(200) not null,
    inspected_at timestamptz not null,
    result varchar(20) not null check (result in ('normal', 'abnormal')),
    abnormal_remark varchar(500),
    revision integer not null check (revision >= 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz
);
create index if not exists ix_eam_inspection_org_inspected on eam_inspection (org_id, inspected_at desc, id);
create index if not exists ix_eam_inspection_equipment on eam_inspection (org_id, equipment_id);

create table if not exists eam_repair (
    id uuid primary key,
    org_id uuid not null,
    equipment_id uuid not null,
    equipment_code varchar(50) not null,
    equipment_name varchar(200) not null,
    fault_desc varchar(2000) not null check (length(trim(fault_desc)) > 0),
    repaired_at timestamptz,
    result varchar(500),
    revision integer not null check (revision >= 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz
);
create index if not exists ix_eam_repair_org_updated on eam_repair (org_id, updated_at desc, id);
create index if not exists ix_eam_repair_equipment on eam_repair (org_id, equipment_id);
