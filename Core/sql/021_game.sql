-- Game 第一版：游戏资料、平台映射、用户关注，以及 Steam 目录同步任务。

create table if not exists game_info (
    id uuid primary key,
    name varchar(256) not null,
    name_en varchar(256) null,
    cover varchar(1024) null,
    banner varchar(1024) null,
    description text null,
    developer varchar(256) null,
    publisher varchar(256) null,
    release_date date null,
    official_url varchar(1024) null,
    score numeric(5,2) not null default 0,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index if not exists ix_game_info_name on game_info (name);
create index if not exists ix_game_info_enabled on game_info (enabled, created_at desc);

create table if not exists game_platform (
    id uuid primary key,
    game_id uuid not null,
    platform varchar(32) not null,
    external_id varchar(64) not null,
    url varchar(1024) null,
    external_updated_at timestamptz null,
    price_change_number bigint null,
    synced_at timestamptz null,
    constraint uk_game_platform_external unique (platform, external_id)
);

create index if not exists ix_game_platform_game on game_platform (game_id, platform);
create index if not exists ix_game_platform_sync on game_platform (platform, external_updated_at desc);

create table if not exists game_follow (
    game_id uuid not null,
    user_id uuid not null,
    created_at timestamptz not null,
    primary key (game_id, user_id)
);

create index if not exists ix_game_follow_user on game_follow (user_id, created_at desc);

insert into sys_job (id, code, name, job_class, cron, args, enabled, created_at)
select '83969084-e25e-4ac8-83d4-9fdbb4f1cf41',
       'game.steam.catalog.sync',
       'Steam 游戏目录同步',
       'Hui.Core.Game.SteamGameSyncJob',
       '0 0 3 * * ?',
       null,
       false,
       now()
where not exists (select 1 from sys_job where code = 'game.steam.catalog.sync');
