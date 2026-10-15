-- 128_creative_asset.sql: CreativeAssets 创作素材平台数据表结构

create table if not exists asset_item (
    id uuid primary key,
    owner_user_id uuid not null,
    category varchar(32) not null,
    title varchar(200) not null,
    description text null,
    tags varchar(500) null,
    visibility varchar(32) not null default 'private',
    license_type varchar(32) not null default 'proprietary',
    status integer not null default 0,
    current_version_id uuid null,
    download_count integer not null default 0,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone null
);

create index if not exists ix_asset_item_owner on asset_item(owner_user_id, created_at desc);
create index if not exists ix_asset_item_pub on asset_item(status, visibility, category, created_at desc);

create table if not exists asset_version (
    id uuid primary key,
    asset_id uuid not null,
    version_number integer not null,
    storage_file_id uuid not null,
    file_name varchar(255) not null,
    file_size bigint not null default 0,
    file_hash varchar(128) null,
    content_type varchar(128) null,
    change_log text null,
    created_at timestamp with time zone not null default now()
);

create unique index if not exists uq_asset_version_num on asset_version(asset_id, version_number);
create index if not exists ix_asset_version_asset on asset_version(asset_id, created_at desc);

create table if not exists asset_project (
    id uuid primary key,
    owner_user_id uuid not null,
    name varchar(200) not null,
    description text null,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone null
);

create index if not exists ix_asset_project_owner on asset_project(owner_user_id, created_at desc);

create table if not exists asset_project_item (
    id uuid primary key,
    project_id uuid not null,
    asset_id uuid not null,
    asset_version_id uuid not null,
    purpose varchar(100) null,
    created_at timestamp with time zone not null default now()
);

create unique index if not exists uq_asset_project_item on asset_project_item(project_id, asset_version_id);
create index if not exists ix_asset_project_item_proj on asset_project_item(project_id, created_at asc);

create table if not exists asset_audit (
    id uuid primary key,
    asset_id uuid not null,
    action varchar(32) not null,
    operator_user_id uuid not null,
    reason text not null,
    created_at timestamp with time zone not null default now()
);

create index if not exists ix_asset_audit_asset on asset_audit(asset_id, created_at desc);
