-- 首页推荐第一版：统一内容索引 + 推荐行为事件。

create table if not exists recommend_item (
    id uuid primary key,
    content_type varchar(32) not null,
    content_id uuid not null,
    author_id uuid null,
    board_id uuid null,
    game_id uuid null,
    published_at timestamptz not null,
    quality_score numeric(8,2) not null default 0,
    hot_score numeric(8,2) not null default 0,
    enabled boolean not null default true,
    updated_at timestamptz null,
    constraint uk_recommend_item_content unique (content_type, content_id)
);

create index if not exists ix_recommend_item_feed on recommend_item (enabled, published_at desc);
create index if not exists ix_recommend_item_author on recommend_item (author_id, published_at desc);
create index if not exists ix_recommend_item_board on recommend_item (board_id, published_at desc);

create table if not exists recommend_event (
    id uuid primary key,
    user_id uuid not null,
    content_type varchar(32) not null,
    content_id uuid not null,
    event_type varchar(32) not null,
    value numeric(12,2) null,
    created_at timestamptz not null
);

create index if not exists ix_recommend_event_user on recommend_event (user_id, created_at desc);
create index if not exists ix_recommend_event_content on recommend_event (content_type, content_id, created_at desc);

-- 给已有公开内容补推荐索引。后续新增 / 修改由业务服务同步维护。
insert into recommend_item
    (id, content_type, content_id, author_id, published_at, enabled)
select id, 'blog', id, author_id, coalesce(published_at, created_at), true
from blog_post
where status = 1
on conflict do nothing;

insert into recommend_item
    (id, content_type, content_id, author_id, board_id, published_at, enabled)
select id, 'forum', id, author_id, board_id, created_at, true
from forum_topic
where status <> 2
on conflict do nothing;

insert into recommend_item
    (id, content_type, content_id, author_id, published_at, enabled)
select id, 'space', id, user_id, created_at, true
from space_post
where visibility = 0
on conflict do nothing;
