create table space_post (
    id uuid primary key,
    user_id uuid not null,
    content text not null,
    visibility smallint not null default 0,
    comment_count integer not null default 0,
    like_count integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index ix_space_post_user_time on space_post (user_id, created_at desc);
create index ix_space_post_visibility_time on space_post (visibility, created_at desc);

create table space_post_image (
    id uuid primary key,
    post_id uuid not null,
    url varchar(500) not null,
    sort integer not null default 0
);

create index ix_space_post_image_post on space_post_image (post_id, sort);

create table space_comment (
    id uuid primary key,
    post_id uuid not null,
    user_id uuid not null,
    parent_id uuid null,
    reply_user_id uuid null,
    content varchar(1000) not null,
    created_at timestamptz not null
);

create index ix_space_comment_post_time on space_comment (post_id, created_at);

create table space_like (
    post_id uuid not null,
    user_id uuid not null,
    created_at timestamptz not null,
    primary key (post_id, user_id)
);

create index ix_space_like_user on space_like (user_id, created_at desc);
