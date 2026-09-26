create table if not exists podcast_info (
    id uuid primary key,
    author_id uuid not null,
    category_id uuid null,
    title varchar(200) not null,
    cover varchar(1024) null,
    description text null,
    status smallint not null default 0,
    episode_count integer not null default 0,
    subscribe_count integer not null default 0,
    published_at timestamptz null,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index if not exists ix_podcast_info_public on podcast_info (status, published_at desc);
create index if not exists ix_podcast_info_author on podcast_info (author_id, created_at desc);
create index if not exists ix_podcast_info_category on podcast_info (category_id, published_at desc);

create table if not exists podcast_episode (
    id uuid primary key,
    podcast_id uuid not null,
    title varchar(200) not null,
    description text null,
    audio_url varchar(1024) not null,
    duration_seconds integer not null default 0,
    sort integer not null default 0,
    status smallint not null default 0,
    play_count integer not null default 0,
    published_at timestamptz null,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index if not exists ix_podcast_episode_list
    on podcast_episode (podcast_id, status, sort desc, published_at desc);

create table if not exists podcast_subscribe (
    podcast_id uuid not null,
    user_id uuid not null,
    created_at timestamptz not null,
    primary key (podcast_id, user_id)
);

create index if not exists ix_podcast_subscribe_user
    on podcast_subscribe (user_id, created_at desc);
