-- PEMS System 基础表
-- PostgreSQL / 物理删除 / UUID v7 由应用层 IdGenerator.New() 生成

create table sys_user (
    id uuid primary key,
    account varchar(64) not null,
    login_name varchar(64) not null,
    password_hash varchar(255) not null,
    state smallint not null default 1,
    last_login_at timestamptz null,
    remark varchar(500) null,
    created_by uuid null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null,
    constraint uk_sys_user_account unique (account),
    constraint uk_sys_user_login_name unique (login_name)
);

create table sys_user_info (
    user_id uuid primary key,
    name varchar(100) null,
    nickname varchar(100) null,
    name_en varchar(100) null,
    avatar varchar(500) null,
    gender smallint null,
    birthday date null,
    bio varchar(500) null,
    language varchar(20) null,
    created_by uuid null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null
);

create table sys_user_other_account (
    id uuid primary key,
    user_id uuid not null,
    account_type varchar(32) not null,
    source varchar(32) null,
    account varchar(255) not null,
    verified boolean not null default false,
    created_by uuid null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null
);

create unique index uk_sys_user_other_account
    on sys_user_other_account (account_type, coalesce(source, ''), account);
create index ix_sys_user_other_account_user on sys_user_other_account (user_id);

create table sys_organization (
    id uuid primary key,
    parent_id uuid null,
    code varchar(64) not null,
    name varchar(100) not null,
    type varchar(32) null,
    sort integer not null default 0,
    enabled boolean not null default true,
    remark varchar(500) null,
    created_by uuid null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null,
    constraint uk_sys_organization_code unique (code)
);

create index ix_sys_organization_parent on sys_organization (parent_id);

create table sys_user_organization (
    user_id uuid not null,
    organization_id uuid not null,
    is_primary boolean not null default false,
    created_by uuid null,
    created_at timestamptz not null,
    primary key (user_id, organization_id)
);

create index ix_sys_user_organization_org on sys_user_organization (organization_id);

create table sys_role (
    id uuid primary key,
    code varchar(64) not null,
    name varchar(100) not null,
    description varchar(500) null,
    enabled boolean not null default true,
    created_by uuid null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null,
    constraint uk_sys_role_code unique (code)
);

create table sys_user_role (
    user_id uuid not null,
    role_id uuid not null,
    created_by uuid null,
    created_at timestamptz not null,
    primary key (user_id, role_id)
);

create index ix_sys_user_role_role on sys_user_role (role_id);

create table sys_fixed_role (
    id uuid primary key,
    code varchar(64) not null,
    name varchar(100) not null,
    description varchar(500) null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_sys_fixed_role_code unique (code)
);

create table sys_role_fixed_role (
    role_id uuid not null,
    fixed_role_id uuid not null,
    created_by uuid null,
    created_at timestamptz not null,
    primary key (role_id, fixed_role_id)
);

create index ix_sys_role_fixed_role_fixed on sys_role_fixed_role (fixed_role_id);

create table sys_role_permission (
    role_id uuid not null,
    permission_code varchar(128) not null,
    created_by uuid null,
    created_at timestamptz not null,
    primary key (role_id, permission_code)
);

create index ix_sys_role_permission_code on sys_role_permission (permission_code);

create table sys_api_action (
    id uuid primary key,
    name varchar(150) not null,
    controller varchar(150) not null,
    action varchar(150) not null,
    http_method varchar(16) not null,
    url varchar(500) not null,
    auth_type varchar(32) not null,
    role_code varchar(64) null,
    permission_code varchar(128) null,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_sys_api_action unique (http_method, url)
);

create table sys_menu (
    id uuid primary key,
    parent_id uuid null,
    system_code varchar(32) not null,
    code varchar(128) not null,
    name varchar(100) not null,
    route varchar(300) null,
    component varchar(300) null,
    icon varchar(100) null,
    sort integer not null default 0,
    visible boolean not null default true,
    enabled boolean not null default true,
    created_by uuid null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null,
    constraint uk_sys_menu_code unique (system_code, code)
);

create index ix_sys_menu_parent on sys_menu (parent_id);
create index ix_sys_menu_system on sys_menu (system_code, sort);

create table sys_menu_button (
    id uuid primary key,
    menu_id uuid not null,
    code varchar(128) not null,
    name varchar(100) not null,
    icon varchar(100) null,
    sort integer not null default 0,
    api_action_id uuid null,
    enabled boolean not null default true,
    created_by uuid null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null,
    constraint uk_sys_menu_button unique (menu_id, code)
);

create index ix_sys_menu_button_api on sys_menu_button (api_action_id);

create table sys_function_action (
    id uuid primary key,
    menu_id uuid null,
    code varchar(128) not null,
    name varchar(100) not null,
    description varchar(500) null,
    api_action_id uuid null,
    enabled boolean not null default true,
    created_by uuid null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null,
    constraint uk_sys_function_action_code unique (code)
);

create index ix_sys_function_action_menu on sys_function_action (menu_id);
create index ix_sys_function_action_api on sys_function_action (api_action_id);

create table sys_dict_type (
    id uuid primary key,
    code varchar(64) not null,
    name varchar(100) not null,
    description varchar(500) null,
    sort integer not null default 0,
    enabled boolean not null default true,
    created_by uuid null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null,
    constraint uk_sys_dict_type_code unique (code)
);

create table sys_dict_item (
    id uuid primary key,
    type_id uuid not null,
    key varchar(128) not null,
    value varchar(255) not null,
    description varchar(500) null,
    sort integer not null default 0,
    enabled boolean not null default true,
    created_by uuid null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null,
    constraint uk_sys_dict_item unique (type_id, key)
);

create index ix_sys_dict_item_type on sys_dict_item (type_id);
