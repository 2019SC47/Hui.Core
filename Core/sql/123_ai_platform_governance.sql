-- AI Platform A1 governance + usage/audit foundation.
create table if not exists ai_provider (
    id uuid primary key,
    code varchar(64) not null unique,
    name varchar(100) not null,
    provider_type varchar(32) not null,
    base_url varchar(500),
    secret_ciphertext text,

    secret_ref varchar(200),
    enabled boolean not null default true,
    config jsonb not null default '{}'::jsonb,
    created_at timestamptz not null,
    updated_at timestamptz
);

create table if not exists ai_model (
    id uuid primary key,
    provider_id uuid not null references ai_provider(id),
    code varchar(64) not null unique,
    remote_model varchar(200) not null,
    display_name varchar(100) not null,
    capabilities jsonb not null default '[]'::jsonb,
    context_length integer,
    data_level_max varchar(20) not null,
    enabled boolean not null default true,
    config jsonb not null default '{}'::jsonb,
    created_at timestamptz not null,
    updated_at timestamptz
);
create index if not exists ix_ai_model_provider on ai_model(provider_id);

create table if not exists ai_model_route (
    id uuid primary key,
    route_code varchar(64) not null unique,
    primary_model_code varchar(64) not null references ai_model(code),
    fallback_model_code varchar(64) references ai_model(code),
    max_data_level varchar(20) not null,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz,
    constraint ck_ai_model_route_distinct check (fallback_model_code is null or fallback_model_code <> primary_model_code)
);

create table if not exists ai_prompt (
    id uuid primary key,
    code varchar(64) not null unique,
    name varchar(100) not null,
    description varchar(500),
    created_at timestamptz not null,
    updated_at timestamptz
);

create table if not exists ai_prompt_version (
    id uuid primary key,
    prompt_id uuid not null references ai_prompt(id),
    version_no integer not null,
    status varchar(20) not null,
    system_prompt text not null,
    output_policy text,
    data_safety_policy text,
    variables jsonb not null default '[]'::jsonb,
    published_at timestamptz,
    published_by uuid,
    created_by uuid not null,
    created_at timestamptz not null,
    constraint uk_ai_prompt_version unique(prompt_id, version_no)
);
create unique index if not exists uk_ai_prompt_one_published
    on ai_prompt_version(prompt_id) where status = 'published';

create table if not exists ai_assistant (
    id uuid primary key,
    code varchar(64) not null unique,
    name varchar(100) not null,
    description varchar(500),
    prompt_version_id uuid references ai_prompt_version(id),
    model_route_code varchar(64) not null references ai_model_route(route_code),
    allowed_tool_codes jsonb not null default '[]'::jsonb,
    allowed_knowledge_spaces jsonb not null default '[]'::jsonb,
    max_data_level varchar(20) not null,
    max_tool_rounds integer not null default 0,
    conversation_policy jsonb not null default '{}'::jsonb,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz
);

create table if not exists ai_usage_record (
    request_id uuid primary key,
    conversation_id uuid,
    user_id uuid not null,
    org_id uuid,
    assistant_code varchar(64),
    provider_code varchar(64),
    model_code varchar(64) not null,
    input_tokens bigint,
    output_tokens bigint,
    cached_tokens bigint,
    tool_calls integer not null default 0,
    duration_ms bigint not null default 0,
    first_token_ms bigint,
    success boolean not null,
    error_code varchar(100),
    cost numeric(18,6),
    currency varchar(10),
    created_at timestamptz not null
);
create index if not exists ix_ai_usage_user_created on ai_usage_record(user_id, created_at desc);
create index if not exists ix_ai_usage_model_created on ai_usage_record(model_code, created_at desc);

create table if not exists ai_audit_record (
    id uuid primary key,
    request_id uuid not null,
    user_id uuid not null,
    org_id uuid,
    assistant_code varchar(64),
    model_code varchar(64) not null,
    prompt_version varchar(100),
    event_type varchar(64) not null,
    tool_code varchar(100),
    target_type varchar(100),
    target_id uuid,
    data_level varchar(20) not null,
    external_processing boolean not null default false,
    success boolean not null,
    error_code varchar(100),
    details jsonb not null default '{}'::jsonb,
    created_at timestamptz not null
);
create index if not exists ix_ai_audit_request on ai_audit_record(request_id);
create index if not exists ix_ai_audit_user_created on ai_audit_record(user_id, created_at desc);

insert into ai_provider(id, code, name, provider_type, base_url, secret_ref, enabled, config, created_at)
values
(md5('aster.ai.provider.ollama')::uuid, 'ollama', '本地 Ollama', 'ollama', 'http://127.0.0.1:11434', null, true, '{"chatPath":"api/chat","modelsPath":"api/tags"}'::jsonb, now()),
(md5('aster.ai.provider.deepseek')::uuid, 'deepseek', 'DeepSeek', 'cloud', 'https://api.deepseek.com', 'env:ASTER_AI_DEEPSEEK_API_KEY', false, '{"chatPath":"chat/completions","modelsPath":"models","disableThinking":true}'::jsonb, now())
on conflict (code) do nothing;

insert into ai_model(id, provider_id, code, remote_model, display_name, capabilities, context_length, data_level_max, enabled, config, created_at)
values
(md5('aster.ai.model.qwen3-8b')::uuid, md5('aster.ai.provider.ollama')::uuid, 'model.qwen3-8b', 'qwen3:8b', 'Qwen3 8B', '["chat","structured_output"]'::jsonb, 4096, 'CONFIDENTIAL', true, '{}'::jsonb, now()),
(md5('aster.ai.model.qwen3-14b')::uuid, md5('aster.ai.provider.ollama')::uuid, 'model.qwen3-14b', 'qwen3:14b', 'Qwen3 14B', '["chat","structured_output"]'::jsonb, 4096, 'CONFIDENTIAL', true, '{}'::jsonb, now()),
(md5('aster.ai.model.deepseek')::uuid, md5('aster.ai.provider.deepseek')::uuid, 'model.deepseek', 'deepseek-flash', 'DeepSeek', '["chat","structured_output"]'::jsonb, null, 'PUBLIC', false, '{}'::jsonb, now())
on conflict (code) do nothing;

insert into ai_model_route(id, route_code, primary_model_code, fallback_model_code, max_data_level, enabled, created_at)
values
(md5('aster.ai.route.general.fast')::uuid, 'general.fast', 'model.qwen3-8b', null, 'CONFIDENTIAL', true, now()),
(md5('aster.ai.route.general.smart')::uuid, 'general.smart', 'model.qwen3-14b', null, 'CONFIDENTIAL', true, now()),
(md5('aster.ai.route.external.deepseek')::uuid, 'external.deepseek', 'model.deepseek', null, 'PUBLIC', true, now())
on conflict (route_code) do nothing;
