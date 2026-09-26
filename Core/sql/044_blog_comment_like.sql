create table if not exists blog_comment_like (
    comment_id uuid not null,
    user_id uuid not null,
    created_at timestamptz not null,
    primary key (comment_id, user_id)
);

create index if not exists ix_blog_comment_like_user_created
    on blog_comment_like (user_id, created_at desc);
