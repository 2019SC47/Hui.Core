-- 系统认证：Refresh Token
-- Access Token 为 JWT，不落库；Refresh Token 只保存 SHA-256 Hash。

create table sys_refresh_token (
    id uuid primary key,
    user_id uuid not null,
    platform varchar(32),
    employee_id uuid,
    org_id uuid,
    top_dept_id uuid,
    dept_id uuid,
    token_hash varchar(64) not null,
    expires_at timestamptz not null,
    created_at timestamptz not null,
    constraint uk_sys_refresh_token_hash unique (token_hash)
);

create index ix_sys_refresh_token_user on sys_refresh_token (user_id);
create index ix_sys_refresh_token_expires on sys_refresh_token (expires_at);

