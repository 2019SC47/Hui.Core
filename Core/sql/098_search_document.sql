-- Search 统一搜索投影。只承载可搜索展示快照，不替代各业务事实表。
create table if not exists search_document (
    content_type varchar(20) not null,
    content_id uuid not null,
    title varchar(500) not null,
    summary text null,
    keywords text null,
    search_text text not null,
    cover varchar(1000) null,
    author_id uuid null,
    author_text varchar(200) null,
    published_at timestamptz not null,
    updated_at timestamptz not null,
    primary key (content_type, content_id)
);

create index if not exists ix_search_document_type_time
    on search_document (content_type, published_at desc, content_id);
create index if not exists ix_search_document_time
    on search_document (published_at desc, content_id);

insert into search_document (
    content_type, content_id, title, summary, keywords, search_text,
    cover, author_id, author_text, published_at, updated_at
)
select item.content_type,
       item.content_id,
       coalesce(item.title, item.summary, ''),
       item.summary,
       null,
       concat_ws(' ', item.title, item.summary),
       item.cover,
       item.author_id,
       null,
       item.published_at,
       coalesce(item.updated_at, item.published_at)
  from recommend_item item
 where item.enabled = true
   and item.content_type in ('blog', 'forum', 'space', 'video')
on conflict (content_type, content_id) do update set
    title = excluded.title,
    summary = excluded.summary,
    keywords = excluded.keywords,
    search_text = excluded.search_text,
    cover = excluded.cover,
    author_id = excluded.author_id,
    author_text = excluded.author_text,
    published_at = excluded.published_at,
    updated_at = excluded.updated_at;

insert into search_document (
    content_type, content_id, title, summary, keywords, search_text,
    cover, author_id, author_text, published_at, updated_at
)
select 'podcast',
       podcast.id,
       podcast.title,
       podcast.description,
       null,
       concat_ws(' ', podcast.title, podcast.description),
       podcast.cover,
       podcast.author_id,
       null,
       coalesce(podcast.published_at, podcast.created_at),
       coalesce(podcast.updated_at, podcast.published_at, podcast.created_at)
  from podcast_info podcast
 where podcast.status = 1
on conflict (content_type, content_id) do update set
    title = excluded.title,
    summary = excluded.summary,
    keywords = excluded.keywords,
    search_text = excluded.search_text,
    cover = excluded.cover,
    author_id = excluded.author_id,
    author_text = excluded.author_text,
    published_at = excluded.published_at,
    updated_at = excluded.updated_at;

insert into search_document (
    content_type, content_id, title, summary, keywords, search_text,
    cover, author_id, author_text, published_at, updated_at
)
select 'game',
       game.id,
       game.name,
       game.description,
       concat_ws(' ', game.name_en, game.developer, game.publisher),
       concat_ws(' ', game.name, game.name_en, game.description, game.developer, game.publisher),
       game.cover,
       null,
       game.developer,
       coalesce(game.updated_at, game.created_at),
       coalesce(game.updated_at, game.created_at)
  from game_info game
 where game.enabled = true
on conflict (content_type, content_id) do update set
    title = excluded.title,
    summary = excluded.summary,
    keywords = excluded.keywords,
    search_text = excluded.search_text,
    cover = excluded.cover,
    author_id = excluded.author_id,
    author_text = excluded.author_text,
    published_at = excluded.published_at,
    updated_at = excluded.updated_at;

insert into search_document (
    content_type, content_id, title, summary, keywords, search_text,
    cover, author_id, author_text, published_at, updated_at
)
select 'mall',
       product.id,
       product.name,
       product.subtitle,
       left(product.detail_content, 4000),
       concat_ws(' ', product.name, product.subtitle, left(product.detail_content, 4000)),
       product.cover,
       null,
       null,
       coalesce(product.updated_at, product.created_at),
       coalesce(product.updated_at, product.created_at)
  from mall_product product
 where product.status = 1
on conflict (content_type, content_id) do update set
    title = excluded.title,
    summary = excluded.summary,
    keywords = excluded.keywords,
    search_text = excluded.search_text,
    cover = excluded.cover,
    author_id = excluded.author_id,
    author_text = excluded.author_text,
    published_at = excluded.published_at,
    updated_at = excluded.updated_at;

insert into search_document (
    content_type, content_id, title, summary, keywords, search_text,
    cover, author_id, author_text, published_at, updated_at
)
select 'user',
       users.id,
       coalesce(info.nickname, info.name, users.account),
       info.bio,
       concat_ws(' ', users.account, users.login_name, info.name, info.nickname, info.name_en),
       concat_ws(' ', users.account, users.login_name, info.name, info.nickname, info.name_en, info.bio),
       info.avatar,
       users.id,
       coalesce(info.nickname, info.name, users.account),
       users.created_at,
       coalesce(info.updated_at, users.updated_at, users.created_at)
  from sys_user users
  left join sys_user_info info on info.user_id = users.id
 where users.state = 1
on conflict (content_type, content_id) do update set
    title = excluded.title,
    summary = excluded.summary,
    keywords = excluded.keywords,
    search_text = excluded.search_text,
    cover = excluded.cover,
    author_id = excluded.author_id,
    author_text = excluded.author_text,
    published_at = excluded.published_at,
    updated_at = excluded.updated_at;
