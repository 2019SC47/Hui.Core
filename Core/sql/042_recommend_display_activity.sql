alter table recommend_item add column if not exists title text null;
alter table recommend_item add column if not exists summary text null;
alter table recommend_item add column if not exists cover text null;

update recommend_item r
set title = p.title,
    summary = p.summary,
    cover = p.cover,
    author_id = p.author_id,
    published_at = coalesce(p.published_at, p.created_at)
from blog_post p
where r.content_type = 'blog' and r.content_id = p.id;

update recommend_item r
set title = t.title,
    summary = left(t.content, 300),
    author_id = t.author_id,
    board_id = t.board_id,
    published_at = t.created_at
from forum_topic t
where r.content_type = 'forum' and r.content_id = t.id;

update recommend_item r
set summary = left(p.content, 300),
    cover = image.url,
    author_id = p.user_id,
    published_at = p.created_at
from space_post p
left join lateral (
    select i.url
    from space_post_image i
    where i.post_id = p.id
    order by i.sort
    limit 1
) image on true
where r.content_type = 'space' and r.content_id = p.id;

insert into recommend_item
    (id, content_type, content_id, author_id, title, summary, cover, published_at, enabled)
select gen_random_uuid(), 'video', v.id, v.author_id, v.title, v.description, v.cover,
       coalesce(v.published_at, v.created_at), v.status = 1
from video_info v
on conflict (content_type, content_id) do update
set author_id = excluded.author_id,
    title = excluded.title,
    summary = excluded.summary,
    cover = excluded.cover,
    published_at = excluded.published_at,
    enabled = excluded.enabled,
    updated_at = now();

create table if not exists space_favorite (
    post_id uuid not null,
    user_id uuid not null,
    created_at timestamptz not null,
    primary key (post_id, user_id)
);

create index if not exists ix_space_favorite_user on space_favorite (user_id, created_at desc);
