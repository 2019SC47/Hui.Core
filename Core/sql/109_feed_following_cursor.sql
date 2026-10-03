-- Following Feed 按作者过滤、发布时间 + 类型 + 内容 UUID 倒序游标读取。
drop index if exists ix_recommend_item_author;
create index if not exists ix_recommend_item_author
    on recommend_item (author_id, published_at desc, content_type desc, content_id desc)
    where enabled = true;
