create table if not exists content_favorite_folder (
    id uuid primary key,
    user_id uuid not null,
    name varchar(50) not null,
    description varchar(200) null,
    is_public boolean not null default false,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create unique index if not exists ux_content_favorite_folder_user_name
    on content_favorite_folder (user_id, name);

create index if not exists ix_content_favorite_folder_user_created
    on content_favorite_folder (user_id, created_at);

create table if not exists content_favorite_folder_item (
    folder_id uuid not null,
    content_type varchar(32) not null,
    content_id uuid not null,
    user_id uuid not null,
    created_at timestamptz not null,
    primary key (folder_id, content_type, content_id)
);

create index if not exists ix_content_favorite_folder_item_folder_created
    on content_favorite_folder_item (folder_id, created_at desc);

create index if not exists ix_content_favorite_folder_item_user_content
    on content_favorite_folder_item (user_id, content_type, content_id);
