create table if not exists ai_assistant_grant (
    id uuid primary key,
    assistant_id uuid not null,
    role_id uuid not null,
    org_id uuid,
    created_at timestamptz not null
);
create unique index if not exists uk_ai_assistant_grant_role_org on ai_assistant_grant
    (assistant_id, role_id, coalesce(org_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table if not exists ai_conversation (
    id uuid primary key,
    user_id uuid not null,
    org_id uuid,
    assistant_id uuid not null,
    prompt_version_id uuid,
    title varchar(160) not null,
    data_level varchar(20) not null,
    status varchar(20) not null default 'active',
    generating_at timestamptz,
    generating_request_id uuid,
    created_at timestamptz not null,
    updated_at timestamptz not null
);
create index if not exists ix_ai_conversation_user_updated on ai_conversation(user_id, updated_at desc);

create table if not exists ai_message (
    id uuid primary key,
    conversation_id uuid not null,
    client_message_id uuid,
    reply_to_id uuid,
    role varchar(20) not null,
    content text not null,
    status varchar(20) not null,
    model_code varchar(64),
    input_tokens bigint,
    output_tokens bigint,
    created_at timestamptz not null,
    updated_at timestamptz not null
);
create index if not exists ix_ai_message_conversation_created on ai_message(conversation_id, created_at, id);
create unique index if not exists uk_ai_message_client on ai_message(conversation_id, client_message_id)
    where client_message_id is not null;
create unique index if not exists uk_ai_message_reply on ai_message(reply_to_id)
    where reply_to_id is not null;
