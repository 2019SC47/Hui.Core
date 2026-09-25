-- 系统配置与平台黑名单。

create table sys_config (
    id uuid primary key,
    config_key varchar(128) not null,
    config_value text,
    group_code varchar(64),
    description varchar(500),
    is_public boolean not null default false,
    enabled boolean not null default true,
    created_by uuid,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_sys_config_key unique (config_key)
);

create index ix_sys_config_group on sys_config (group_code, enabled);

create table sys_blacklist (
    id uuid primary key,
    type varchar(16) not null,
    user_id uuid,
    value varchar(256),
    reason varchar(500),
    expires_at timestamptz,
    enabled boolean not null default true,
    created_by uuid,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz
);

create index ix_sys_blacklist_user on sys_blacklist (user_id, enabled, expires_at);
create index ix_sys_blacklist_value on sys_blacklist (type, value, enabled);
