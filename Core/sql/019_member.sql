-- 会员体系：默认平台会员 + 超级会员 + 每日签到。

create table if not exists member_profile (
    user_id uuid primary key,
    level varchar(16) not null default 'normal',
    super_expires_at timestamptz null,
    total_checkin_count integer not null default 0,
    continuous_checkin_days integer not null default 0,
    last_checkin_date date null,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index if not exists ix_member_profile_level on member_profile (level, super_expires_at);

create table if not exists member_checkin (
    id uuid primary key,
    user_id uuid not null,
    checkin_date date not null,
    continuous_days integer not null,
    created_at timestamptz not null,
    constraint uk_member_checkin_user_date unique (user_id, checkin_date)
);

create index if not exists ix_member_checkin_user on member_checkin (user_id, checkin_date desc);
