insert into sys_fixed_role (id, code, name, description, created_at)
select '4aa251ab-86fb-4d50-9bb7-b4371f38d001',
       'LAYOUT_ADMINISTRATOR',
       '布局管理员',
       '可维护管理员布局方案、全局默认布局和列权限',
       now()
where not exists (select 1 from sys_fixed_role where code = 'LAYOUT_ADMINISTRATOR');

do $$
begin
    if exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'sys_grid_layout' and column_name = 'layout_key'
    ) and not exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'sys_grid_layout' and column_name = 'grid_key'
    ) then
        alter table sys_grid_layout rename column layout_key to grid_key;
    end if;

    if exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'sys_grid_layout' and column_name = 'columns'
    ) and not exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'sys_grid_layout' and column_name = 'layout_json'
    ) then
        alter table sys_grid_layout rename column columns to layout_json;
    end if;
end $$;

alter table sys_grid_layout drop constraint if exists uk_sys_grid_layout_owner;

alter table sys_grid_layout
    add column if not exists scene_key varchar(64),
    add column if not exists layout_name varchar(200),
    add column if not exists scope_type varchar(1),
    add column if not exists is_public_default boolean,
    add column if not exists created_at timestamptz;

alter table sys_grid_layout alter column menu_code type varchar(128);
alter table sys_grid_layout alter column grid_key type varchar(128);

update sys_grid_layout
set layout_json = jsonb_build_object('schemaVersion', 1, 'columns', layout_json)
where jsonb_typeof(layout_json) = 'array';

update sys_grid_layout
set scene_key = coalesce(nullif(scene_key, ''), 'DEFAULT'),
    layout_name = coalesce(nullif(layout_name, ''), '我的布局'),
    scope_type = coalesce(nullif(scope_type, ''), 'U'),
    is_public_default = coalesce(is_public_default, false),
    created_at = coalesce(created_at, updated_at, now()),
    updated_at = coalesce(updated_at, now());

alter table sys_grid_layout
    alter column user_id set not null,
    alter column menu_code set not null,
    alter column grid_key set not null,
    alter column scene_key set default 'DEFAULT',
    alter column scene_key set not null,
    alter column layout_name set not null,
    alter column scope_type set default 'U',
    alter column scope_type set not null,
    alter column layout_json set not null,
    alter column is_public_default set default false,
    alter column is_public_default set not null,
    alter column created_at set not null,
    alter column updated_at set not null;

do $$
begin
    if not exists (
        select 1 from pg_constraint where conname = 'ck_sys_grid_layout_scope_type'
    ) then
        alter table sys_grid_layout
            add constraint ck_sys_grid_layout_scope_type check (scope_type in ('U', 'P'));
    end if;
end $$;

create index if not exists ix_sys_grid_layout_menu
    on sys_grid_layout (menu_code, grid_key, scene_key);

create unique index if not exists ux_sys_grid_layout_user_name
    on sys_grid_layout (user_id, menu_code, grid_key, scene_key, layout_name)
    where scope_type = 'U';

create unique index if not exists ux_sys_grid_layout_public_name
    on sys_grid_layout (menu_code, grid_key, scene_key, layout_name)
    where scope_type = 'P';

create unique index if not exists ux_sys_grid_layout_public_default
    on sys_grid_layout (menu_code, grid_key, scene_key)
    where scope_type = 'P' and is_public_default;

create table if not exists sys_grid_layout_preferred (
    user_id uuid not null,
    menu_code varchar(128) not null,
    grid_key varchar(128) not null,
    scene_key varchar(64) not null default 'DEFAULT',
    layout_id uuid not null,
    updated_at timestamptz not null,
    primary key (user_id, menu_code, grid_key, scene_key)
);

create index if not exists ix_sys_grid_layout_preferred_layout
    on sys_grid_layout_preferred (layout_id);

create table if not exists sys_grid_column_perm (
    id uuid primary key,
    menu_code varchar(128) not null,
    grid_key varchar(128) not null,
    scene_key varchar(64) not null default 'DEFAULT',
    role_key varchar(64) not null,
    column_id varchar(128) not null,
    can_view boolean not null default true,
    can_edit boolean not null default true,
    updated_at timestamptz not null,
    constraint uk_sys_grid_column_perm unique (menu_code, grid_key, scene_key, role_key, column_id)
);

create index if not exists ix_sys_grid_column_perm_scope
    on sys_grid_column_perm (menu_code, grid_key, scene_key);
