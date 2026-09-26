create table if not exists video_play_progress (
    user_id uuid not null,
    video_id uuid not null,
    seconds integer not null default 0,
    duration_seconds integer not null default 0,
    updated_at timestamptz not null,
    primary key (user_id, video_id)
);

create index if not exists ix_video_play_progress_video
    on video_play_progress (video_id);
