-- Poll 扩展性与高并发基础：定义版本、结果版本及大表访问索引。
alter table poll
    add column if not exists revision integer not null default 0,
    add column if not exists result_revision bigint not null default 0;

-- 有效票/治理回算按 poll + status 扫描，避免大表全扫。
create index if not exists ix_poll_ballot_poll_status_id
    on poll_ballot (poll_id, status, id);

-- 业务对象查主投票需要稳定取最近绑定；替换早期不带时间的索引。
drop index if exists ix_poll_binding_target;
create index if not exists ix_poll_binding_target_created
    on poll_binding (target_type, target_id, bind_role, created_at desc, poll_id);

-- Forum / Space 首批规则：一个源对象只允许一个 primary Poll，并发绑定由数据库兜底。
create unique index if not exists ux_poll_binding_forum_space_primary
    on poll_binding (target_type, target_id, bind_role)
    where bind_role = 'primary'
      and target_type in ('forum.topic', 'space.post');
