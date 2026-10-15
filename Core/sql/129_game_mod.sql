-- 129_game_mod.sql: Workshop 游戏模组社区核心数据表结构

create table if not exists game_mod (
    id uuid primary key,
    game_id uuid not null,
    author_id uuid not null,
    mod_identifier varchar(64) not null,
    title varchar(200) not null,
    summary varchar(500) null,
    description text null,
    cover varchar(500) null,
    category varchar(32) not null default 'data',
    tags varchar(500) null,
    license varchar(64) not null default 'CC-BY-4.0',
    api_version integer not null default 1,
    status smallint not null default 0,
    current_version_id uuid null,
    download_count integer not null default 0,
    subscription_count integer not null default 0,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone null
);

create unique index if not exists uq_game_mod_ident on game_mod(game_id, mod_identifier);
create index if not exists ix_game_mod_pub on game_mod(game_id, status, created_at desc);
create index if not exists ix_game_mod_author on game_mod(author_id, created_at desc);

create table if not exists game_mod_version (
    id uuid primary key,
    mod_id uuid not null,
    version_str varchar(32) not null,
    version_code integer not null,
    game_version_range varchar(64) null,
    storage_file_id uuid not null,
    file_name varchar(255) not null,
    file_size bigint not null default 0,
    file_hash varchar(128) null,
    changelog text null,
    status smallint not null default 1,
    created_at timestamp with time zone not null default now()
);

create unique index if not exists uq_game_mod_ver_code on game_mod_version(mod_id, version_code);
create index if not exists ix_game_mod_ver_mod on game_mod_version(mod_id, created_at desc);

create table if not exists game_mod_subscription (
    id uuid primary key,
    user_id uuid not null,
    mod_id uuid not null,
    created_at timestamp with time zone not null default now()
);

create unique index if not exists uq_game_mod_sub on game_mod_subscription(user_id, mod_id);
create index if not exists ix_game_mod_sub_mod on game_mod_subscription(mod_id, created_at desc);

create table if not exists game_mod_audit (
    id uuid primary key,
    mod_id uuid not null,
    operator_user_id uuid not null,
    action varchar(32) not null,
    reason varchar(500) not null,
    created_at timestamp with time zone not null default now()
);

create index if not exists ix_game_mod_audit_mod on game_mod_audit(mod_id, created_at desc);
