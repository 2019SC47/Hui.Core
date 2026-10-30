-- 127_literature.sql: Literature 小说连载平台数据结构

create table if not exists lit_work (
    id uuid primary key,
    author_id uuid not null,
    title varchar(200) not null,
    summary text null,
    cover_file_id uuid null,
    category_name varchar(64) not null default 'default',
    status smallint not null default 0,
    total_words integer not null default 0,
    chapter_count integer not null default 0,
    view_count integer not null default 0,
    revision integer not null default 1,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone null
);

create index if not exists ix_lit_work_status on lit_work(status, created_at desc);
create index if not exists ix_lit_work_author on lit_work(author_id, created_at desc);

create table if not exists lit_volume (
    id uuid primary key,
    work_id uuid not null,
    title varchar(100) not null,
    sort_order integer not null default 0,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone null
);

create index if not exists ix_lit_volume_work on lit_volume(work_id, sort_order asc);

create table if not exists lit_chapter (
    id uuid primary key,
    work_id uuid not null,
    volume_id uuid not null,
    title varchar(200) not null,
    sort_order integer not null default 0,
    word_count integer not null default 0,
    status smallint not null default 0,
    draft_content text not null default '',
    published_content text not null default '',
    published_at timestamp with time zone null,
    revision integer not null default 1,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone null
);

create index if not exists ix_lit_chapter_work_vol on lit_chapter(work_id, volume_id, sort_order asc);
create index if not exists ix_lit_chapter_status on lit_chapter(status, published_at desc);

create table if not exists lit_bookshelf (
    id uuid primary key,
    user_id uuid not null,
    work_id uuid not null,
    created_at timestamp with time zone not null default now(),
    constraint uk_lit_bookshelf unique (user_id, work_id)
);

create table if not exists lit_reading_progress (
    id uuid primary key,
    user_id uuid not null,
    work_id uuid not null,
    chapter_id uuid not null,
    position integer not null default 0,
    updated_at timestamp with time zone not null default now(),
    constraint uk_lit_reading_progress unique (user_id, work_id)
);

create table if not exists lit_work_audit (
    id uuid primary key,
    target_type varchar(32) not null,
    target_id uuid not null,
    operator_user_id uuid not null,
    from_status smallint not null,
    to_status smallint not null,
    reason varchar(500) not null,
    created_at timestamp with time zone not null default now()
);

create index if not exists ix_lit_work_audit_target on lit_work_audit(target_type, target_id, created_at desc);
