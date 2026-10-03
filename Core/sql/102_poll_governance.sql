-- Poll 改票幂等历史与管理治理审计。
create table if not exists poll_ballot_command (
    poll_id uuid not null,
    voter_user_id uuid not null,
    client_command_id uuid not null,
    ballot_id uuid not null,
    ballot_revision integer not null,
    option_ids jsonb not null,
    created_at timestamptz not null,
    primary key (poll_id, voter_user_id, client_command_id)
);

create index if not exists ix_poll_ballot_command_ballot_revision
    on poll_ballot_command (ballot_id, ballot_revision desc);

create table if not exists poll_governance_audit (
    id uuid primary key,
    poll_id uuid not null,
    ballot_id uuid null,
    action varchar(40) not null,
    reason varchar(500) not null,
    operator_user_id uuid not null,
    before_status varchar(20) null,
    after_status varchar(20) null,
    ballot_revision integer null,
    before_result_revision bigint null,
    after_result_revision bigint null,
    created_at timestamptz not null
);

create index if not exists ix_poll_governance_audit_poll_created
    on poll_governance_audit (poll_id, created_at desc, id);
create index if not exists ix_poll_governance_audit_ballot_created
    on poll_governance_audit (ballot_id, created_at desc, id)
    where ballot_id is not null;
