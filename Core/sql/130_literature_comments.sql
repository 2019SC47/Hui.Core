-- 130_literature_comments.sql: Literature 小说连载平台评论与点赞表结构

create table if not exists lit_comment (
    id uuid primary key,
    work_id uuid not null,
    chapter_id uuid null,
    user_id uuid not null,
    parent_id uuid null,
    root_id uuid null,
    content varchar(1000) not null,
    like_count integer not null default 0,
    reply_count integer not null default 0,
    is_top boolean not null default false,
    status smallint not null default 1,
    created_at timestamp with time zone not null default now()
);

create index if not exists ix_lit_comment_work on lit_comment(work_id, created_at desc);
create index if not exists ix_lit_comment_chapter on lit_comment(chapter_id, created_at desc);
create index if not exists ix_lit_comment_user on lit_comment(user_id, created_at desc);
create index if not exists ix_lit_comment_root on lit_comment(root_id, created_at asc);

create table if not exists lit_comment_like (
    id uuid primary key,
    comment_id uuid not null,
    user_id uuid not null,
    created_at timestamp with time zone not null default now(),
    constraint uk_lit_comment_like unique (comment_id, user_id)
);

create index if not exists ix_lit_comment_like_comment on lit_comment_like(comment_id);
