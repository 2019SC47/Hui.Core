-- Poll 公共投票能力。POLL0 先支持登录用户、单选、不可改单，表结构保留后续多选/Binding 扩展字段。
create table if not exists poll (
    id uuid primary key,
    creator_user_id uuid not null,
    title varchar(300) not null,
    description varchar(2000) null,
    status varchar(20) not null,
    choice_mode varchar(20) not null,
    min_choices integer not null default 1,
    max_choices integer not null default 1,
    allow_change boolean not null default false,
    anonymous_mode varchar(20) not null,
    result_policy varchar(24) not null,
    voter_policy varchar(24) not null,
    starts_at timestamptz null,
    ends_at timestamptz null,
    closed_at timestamptz null,
    total_ballots bigint not null default 0,
    total_choices bigint not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index if not exists ix_poll_creator_created
    on poll (creator_user_id, created_at desc);
create index if not exists ix_poll_status_ends
    on poll (status, ends_at);

create table if not exists poll_option (
    id uuid primary key,
    poll_id uuid not null,
    option_no integer not null,
    text varchar(500) not null,
    description varchar(1000) null,
    media_file_id uuid null,
    enabled boolean not null default true,
    vote_count bigint not null default 0,
    sort integer not null default 0,
    metadata jsonb not null default '{}'::jsonb,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create unique index if not exists ux_poll_option_poll_no
    on poll_option (poll_id, option_no);
create index if not exists ix_poll_option_poll_sort
    on poll_option (poll_id, sort, option_no);

create table if not exists poll_binding (
    poll_id uuid not null,
    target_type varchar(40) not null,
    target_id uuid not null,
    bind_role varchar(20) not null default 'primary',
    created_by uuid not null,
    created_at timestamptz not null,
    primary key (poll_id, target_type, target_id, bind_role)
);

create index if not exists ix_poll_binding_target
    on poll_binding (target_type, target_id, bind_role);

create table if not exists poll_ballot (
    id uuid primary key,
    poll_id uuid not null,
    voter_user_id uuid null,
    voter_key varchar(128) null,
    revision integer not null default 0,
    submitted_at timestamptz not null,
    updated_at timestamptz null,
    status varchar(20) not null,
    client_command_id uuid null
);

create unique index if not exists ux_poll_ballot_valid_user
    on poll_ballot (poll_id, voter_user_id)
    where voter_user_id is not null and status = 'valid';
create unique index if not exists ux_poll_ballot_command
    on poll_ballot (poll_id, voter_user_id, client_command_id)
    where voter_user_id is not null and client_command_id is not null;
create index if not exists ix_poll_ballot_poll_time
    on poll_ballot (poll_id, submitted_at desc);

create table if not exists poll_ballot_choice (
    ballot_id uuid not null,
    option_id uuid not null,
    rank_no integer null,
    created_at timestamptz not null,
    primary key (ballot_id, option_id)
);

create index if not exists ix_poll_ballot_choice_option
    on poll_ballot_choice (option_id, ballot_id);
