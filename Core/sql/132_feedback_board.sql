-- 132_feedback_board.sql: 建议公开榜与一人一票。历史反馈默认不公开。

alter table fb_feedback add column if not exists is_public boolean not null default false;
alter table fb_feedback add column if not exists published_at timestamp with time zone null;
alter table fb_feedback add column if not exists vote_count integer not null default 0;

create table if not exists fb_feedback_vote (
    feedback_id uuid not null,
    user_id uuid not null,
    created_at timestamp with time zone not null default now(),
    primary key (feedback_id, user_id)
);

create index if not exists ix_fb_feedback_board
    on fb_feedback (vote_count desc, published_at desc)
    where is_public;
