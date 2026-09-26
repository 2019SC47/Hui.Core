create table if not exists video_info (
    id uuid primary key,
    author_id uuid not null,
    category_id uuid null,
    title varchar(200) not null,
    description text null,
    cover varchar(1024) null,
    video_url varchar(1024) not null,
    duration_seconds integer not null default 0,
    tags jsonb not null default '[]'::jsonb,
    status smallint not null default 0,
    danmaku_enabled boolean not null default true,
    play_count integer not null default 0,
    like_count integer not null default 0,
    favorite_count integer not null default 0,
    danmaku_count integer not null default 0,
    published_at timestamptz null,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index if not exists ix_video_info_public
    on video_info (status, published_at desc);
create index if not exists ix_video_info_author
    on video_info (author_id, created_at desc);
create index if not exists ix_video_info_category
    on video_info (category_id, published_at desc);

create table if not exists video_like (
    video_id uuid not null,
    user_id uuid not null,
    created_at timestamptz not null,
    primary key (video_id, user_id)
);

create table if not exists video_favorite (
    video_id uuid not null,
    user_id uuid not null,
    created_at timestamptz not null,
    primary key (video_id, user_id)
);

create index if not exists ix_video_favorite_user
    on video_favorite (user_id, created_at desc);

create table if not exists video_comment (
    id uuid primary key,
    video_id uuid not null,
    user_id uuid not null,
    parent_id uuid null,
    reply_user_id uuid null,
    content varchar(1000) not null,
    like_count integer not null default 0,
    is_top boolean not null default false,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index if not exists ix_video_comment_video
    on video_comment (video_id, is_top desc, created_at, id);

create table if not exists video_comment_like (
    comment_id uuid not null,
    user_id uuid not null,
    created_at timestamptz not null,
    primary key (comment_id, user_id)
);

create table if not exists video_danmaku (
    id uuid primary key,
    video_id uuid not null,
    user_id uuid not null,
    time_sec numeric(10,3) not null,
    content varchar(100) not null,
    color varchar(7) not null default '#ffffff',
    mode smallint not null default 0,
    created_at timestamptz not null
);

create index if not exists ix_video_danmaku_timeline
    on video_danmaku (video_id, time_sec, created_at);
