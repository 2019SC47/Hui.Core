-- Circle 计数对账治理审计。member_count 由增量维护，漂移后经治理回算恢复。
create table if not exists circle_governance_audit (
    id uuid primary key,
    circle_id uuid not null,
    action varchar(40) not null,
    reason varchar(500) not null,
    operator_user_id uuid not null,
    before_member_count integer not null,
    after_member_count integer not null,
    created_at timestamptz not null
);

create index if not exists ix_circle_governance_audit_circle_created
    on circle_governance_audit (circle_id, created_at desc, id);
