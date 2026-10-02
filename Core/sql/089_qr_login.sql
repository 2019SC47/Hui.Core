create table if not exists sys_qr_login (
    id uuid primary key,
    token_hash varchar(64) not null,
    state smallint not null default 0,
    user_id uuid,
    platform varchar(32),
    browser varchar(256),
    create_ip varchar(64),
    scan_ip varchar(64),
    expires_at timestamptz not null,
    scanned_at timestamptz,
    confirmed_at timestamptz,
    consumed_at timestamptz,
    created_at timestamptz not null,
    constraint uk_sys_qr_login_hash unique (token_hash)
);

create index ix_sys_qr_login_expires on sys_qr_login (expires_at);

insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '4aa251ab-86fb-4d50-9bb7-b4371f38b006', 'security.auth.qr_per_minute', '30', 'security.auth', '扫码登录取码每 IP 每分钟最大请求数', false, true, now()
where not exists (select 1 from sys_config where config_key = 'security.auth.qr_per_minute');
