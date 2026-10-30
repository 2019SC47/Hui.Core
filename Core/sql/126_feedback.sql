-- 126_feedback.sql: 用户反馈与建议平台数据表结构定义

create table if not exists fb_feedback (
    id uuid primary key,
    product_code varchar(64) not null,
    type varchar(32) not null,
    title varchar(200) not null,
    description text not null,
    submitter_user_id uuid not null,
    assignee_user_id uuid null,
    status varchar(32) not null default 'pending',
    revision integer not null default 0,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone null
);

create index if not exists ix_fb_feedback_submitter on fb_feedback(submitter_user_id, created_at desc);
create index if not exists ix_fb_feedback_status on fb_feedback(status, created_at desc);
create index if not exists ix_fb_feedback_product_status on fb_feedback(product_code, status, created_at desc);

create table if not exists fb_feedback_attachment (
    id uuid primary key,
    feedback_id uuid not null,
    file_id uuid not null,
    sort_order integer not null default 0,
    created_at timestamp with time zone not null default now()
);

create index if not exists ix_fb_feedback_attachment_feedback on fb_feedback_attachment(feedback_id, sort_order);

create table if not exists fb_feedback_event (
    id uuid primary key,
    feedback_id uuid not null,
    from_status varchar(32) null,
    to_status varchar(32) not null,
    actor_user_id uuid not null,
    public_message text null,
    internal_note text null,
    created_at timestamp with time zone not null default now()
);

create index if not exists ix_fb_feedback_event_feedback on fb_feedback_event(feedback_id, created_at asc);
