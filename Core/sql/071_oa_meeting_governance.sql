alter table oa_meeting add column revision integer not null default 0 check(revision>=0);
create table oa_meeting_action (
 id uuid primary key, meeting_id uuid not null, command_id uuid not null unique,
 operator_user_id uuid not null, reason varchar(500) not null, occurred_at timestamptz not null
);
create index ix_oa_meeting_action on oa_meeting_action(meeting_id,occurred_at);
