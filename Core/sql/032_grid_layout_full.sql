alter table sys_grid_layout rename column layout_key to grid_key;
alter table sys_grid_layout rename column columns to layout_json;

alter table sys_grid_layout add column if not exists scene_key varchar(64) not null default 'DEFAULT';
alter table sys_grid_layout add column if not exists layout_name varchar(200) not null default '默认布局';
alter table sys_grid_layout add column if not exists scope_type varchar(1) not null default 'U';
alter table sys_grid_layout add column if not exists is_public_default boolean not null default false;
alter table sys_grid_layout add column if not exists created_at timestamptz;

update sys_grid_layout set created_at = updated_at where created_at is null;
alter table sys_grid_layout alter column created_at set not null;

alter table sys_grid_layout drop constraint if exists uk_sys_grid_layout_owner;
alter table sys_grid_layout
    add constraint uk_sys_grid_layout_name unique (user_id, menu_code, grid_key, scene_key, layout_name, scope_type);

drop index if exists ix_sys_grid_layout_user_menu;
create index if not exists ix_sys_grid_layout_user_menu
    on sys_grid_layout (user_id, menu_code, grid_key, scene_key);
create index if not exists ix_sys_grid_layout_public
    on sys_grid_layout (menu_code, grid_key, scene_key, scope_type, is_public_default);

create table if not exists sys_grid_layout_preferred (
    user_id uuid not null,
    menu_code varchar(128) not null,
    grid_key varchar(128) not null,
    scene_key varchar(64) not null default 'DEFAULT',
    layout_id uuid not null,
    updated_at timestamptz not null,
    primary key (user_id, menu_code, grid_key, scene_key)
);

create index if not exists ix_sys_grid_layout_preferred_layout on sys_grid_layout_preferred (layout_id);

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

insert into sys_fixed_role (id, code, name, description, created_at)
select '4aa251ab-86fb-4d50-9bb7-b4371f38d001',
       'LAYOUT_ADMINISTRATOR',
       '布局管理员',
       '维护管理员布局、全局默认布局和 Grid 列权限',
       now()
where not exists (select 1 from sys_fixed_role where code = 'LAYOUT_ADMINISTRATOR');
