-- Topic 计数对账治理审计。follower_count / content_count 由增量维护，漂移后经治理回算恢复。
create table if not exists topic_governance_audit (
    id uuid primary key,
    topic_id uuid not null,
    action varchar(40) not null,
    reason varchar(500) not null,
    operator_user_id uuid not null,
    before_follower_count bigint not null,
    after_follower_count bigint not null,
    before_content_count bigint not null,
    after_content_count bigint not null,
    created_at timestamptz not null
);

create index if not exists ix_topic_governance_audit_topic_created
    on topic_governance_audit (topic_id, created_at desc, id);
