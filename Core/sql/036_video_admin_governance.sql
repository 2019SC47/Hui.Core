alter table video_comment
    add column if not exists hidden boolean not null default false;

alter table video_danmaku
    add column if not exists enabled boolean not null default true;

create index if not exists ix_video_comment_manage
    on video_comment (video_id, hidden, is_top desc, created_at desc);

create index if not exists ix_video_danmaku_manage
    on video_danmaku (video_id, enabled, created_at desc);
