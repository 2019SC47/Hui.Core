create table video_category (
    id uuid primary key,
    name varchar(80) not null,
    sort integer not null default 0,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz,
    constraint uk_video_category_name unique (name)
);

create index ix_video_category_sort on video_category (enabled, sort, name);

create table podcast_category (
    id uuid primary key,
    name varchar(80) not null,
    sort integer not null default 0,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz,
    constraint uk_podcast_category_name unique (name)
);

create index ix_podcast_category_sort on podcast_category (enabled, sort, name);

insert into video_category (id, name, sort, enabled, created_at) values
('8ab251ab-86fb-4d50-9bb7-b4371f38a001', '动画', 10, true, now()),
('8ab251ab-86fb-4d50-9bb7-b4371f38a002', '游戏', 20, true, now()),
('8ab251ab-86fb-4d50-9bb7-b4371f38a003', '科技', 30, true, now()),
('8ab251ab-86fb-4d50-9bb7-b4371f38a004', '生活', 40, true, now()),
('8ab251ab-86fb-4d50-9bb7-b4371f38a005', '影视', 50, true, now());

insert into podcast_category (id, name, sort, enabled, created_at) values
('8ab251ab-86fb-4d50-9bb7-b4371f38b001', '科技', 10, true, now()),
('8ab251ab-86fb-4d50-9bb7-b4371f38b002', '游戏', 20, true, now()),
('8ab251ab-86fb-4d50-9bb7-b4371f38b003', '文化', 30, true, now()),
('8ab251ab-86fb-4d50-9bb7-b4371f38b004', '生活', 40, true, now()),
('8ab251ab-86fb-4d50-9bb7-b4371f38b005', '音乐', 50, true, now());
