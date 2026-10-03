-- Circle 游标分页按时间 + UUID 倒序，索引方向与查询保持一致。
drop index if exists ix_circle_discovery;
create index if not exists ix_circle_discovery
    on circle (visibility, status, created_at desc, id desc);

create index if not exists ix_circle_created
    on circle (created_at desc, id desc);

drop index if exists ix_circle_member_user_status;
create index if not exists ix_circle_member_user_status
    on circle_member (user_id, status, joined_at desc, circle_id desc);

drop index if exists ix_circle_member_circle_status;
create index if not exists ix_circle_member_circle_status
    on circle_member (circle_id, status, joined_at desc, user_id desc);
