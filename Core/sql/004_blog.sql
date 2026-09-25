-- Blog 模块第一版。用户端与管理端 API 分模块，共享数据表。

create table blog_post (
    id uuid primary key,
    author_id uuid not null,
    title varchar(200) not null,
    summary varchar(500) null,
    content text not null,
    cover varchar(500) null,
    status smallint not null default 0,
    published_at timestamptz null,
    view_count integer not null default 0,
    comment_count integer not null default 0,
    like_count integer not null default 0,
    favorite_count integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index ix_blog_post_author on blog_post (author_id, created_at desc);
create index ix_blog_post_status on blog_post (status, published_at desc);

create table blog_comment (
    id uuid primary key,
    post_id uuid not null,
    user_id uuid not null,
    parent_id uuid null,
    reply_user_id uuid null,
    content varchar(2000) not null,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index ix_blog_comment_post on blog_comment (post_id, created_at);
create index ix_blog_comment_parent on blog_comment (parent_id);

create table blog_tag (
    id uuid primary key,
    name varchar(50) not null,
    sort integer not null default 0,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_blog_tag_name unique (name)
);

create table blog_post_tag (
    post_id uuid not null,
    tag_id uuid not null,
    primary key (post_id, tag_id)
);

create index ix_blog_post_tag_tag on blog_post_tag (tag_id, post_id);

create table blog_like (
    post_id uuid not null,
    user_id uuid not null,
    created_at timestamptz not null,
    primary key (post_id, user_id)
);

create index ix_blog_like_user on blog_like (user_id, created_at desc);

create table blog_favorite (
    post_id uuid not null,
    user_id uuid not null,
    created_at timestamptz not null,
    primary key (post_id, user_id)
);

create index ix_blog_favorite_user on blog_favorite (user_id, created_at desc);
