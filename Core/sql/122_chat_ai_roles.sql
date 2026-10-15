create table chat_ai_user_profile (
    user_id uuid primary key, enabled boolean not null default false,
    persona varchar(1000) not null, model_code varchar(64) not null,
    revision integer not null, updated_by uuid not null, updated_at timestamptz not null,
    constraint ck_chat_ai_profile_model check (model_code in ('general.fast','general.smart')),
    constraint ck_chat_ai_profile_revision check (revision > 0)
);
create table chat_ai_session_setting (
    session_id uuid primary key, model_code varchar(64) not null,
    updated_by uuid not null, updated_at timestamptz not null,
    constraint ck_chat_ai_session_model check (model_code in ('general.fast','general.smart'))
);
create table chat_ai_reply_job (
    source_message_id uuid primary key, session_id uuid not null, user_id uuid not null,
    bot_user_id uuid not null, model_code varchar(64) not null, profile_revision integer not null,
    state varchar(16) not null, attempts integer not null default 0, next_attempt_at timestamptz not null,
    lease_id uuid null, lease_until timestamptz null, reply_message_id uuid null,
    failure_code varchar(64) null, created_at timestamptz not null, updated_at timestamptz not null,
    constraint ck_chat_ai_job_state check (state in ('pending','running','done','failed','canceled')),
    constraint ck_chat_ai_job_attempts check (attempts between 0 and 5),
    constraint ck_chat_ai_job_model check (model_code in ('general.fast','general.smart'))
);
create index ix_chat_ai_job_pending on chat_ai_reply_job (next_attempt_at,created_at) where state='pending';
create index ix_chat_ai_job_expired on chat_ai_reply_job (lease_until) where state='running';
create index ix_chat_ai_job_session on chat_ai_reply_job (session_id,user_id,created_at desc);
create unique index uk_chat_ai_job_running_session on chat_ai_reply_job (session_id) where state='running';
alter table chat_message add column if not exists is_ai_generated boolean not null default false;
alter table chat_message add column if not exists ai_model_code varchar(64) null;
