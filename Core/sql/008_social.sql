create table social_contact_group (
    id uuid primary key,
    user_id uuid not null,
    name varchar(100) not null,
    sort integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_social_contact_group unique (user_id, name)
);

create index ix_social_contact_group_user on social_contact_group (user_id, sort);

create table social_friend (
    user_id uuid not null,
    friend_id uuid not null,
    remark varchar(100) null,
    group_id uuid null,
    created_at timestamptz not null,
    primary key (user_id, friend_id)
);

create index ix_social_friend_friend on social_friend (friend_id);
create index ix_social_friend_group on social_friend (user_id, group_id);

create table social_friend_request (
    id uuid primary key,
    from_user_id uuid not null,
    to_user_id uuid not null,
    message varchar(300) null,
    status smallint not null default 0,
    created_at timestamptz not null,
    handled_at timestamptz null
);

create index ix_social_friend_request_to on social_friend_request (to_user_id, status, created_at desc);
create index ix_social_friend_request_from on social_friend_request (from_user_id, status, created_at desc);
