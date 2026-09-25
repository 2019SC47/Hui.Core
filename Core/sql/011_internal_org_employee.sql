-- 内部平台组织、部门、员工与 Refresh Token 组织上下文。

create table sys_department (
    id uuid primary key,
    org_id uuid not null,
    parent_id uuid,
    code varchar(64) not null,
    name varchar(128) not null,
    sort integer not null default 0,
    enabled boolean not null default true,
    remark varchar(500),
    created_by uuid,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_sys_department_org_code unique (org_id, code)
);

create index ix_sys_department_org_parent on sys_department (org_id, parent_id, sort);

create table sys_employee (
    id uuid primary key,
    user_id uuid not null,
    org_id uuid not null,
    top_dept_id uuid not null,
    dept_id uuid not null,
    employee_no varchar(64) not null,
    name varchar(128) not null,
    job_title varchar(128),
    mobile varchar(64),
    email varchar(256),
    state smallint not null default 1,
    joined_at timestamptz,
    left_at timestamptz,
    created_by uuid,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_sys_employee_org_no unique (org_id, employee_no),
    constraint uk_sys_employee_org_user unique (org_id, user_id)
);

create index ix_sys_employee_user on sys_employee (user_id);
create index ix_sys_employee_org_dept on sys_employee (org_id, dept_id, state);
create index ix_sys_employee_top_dept on sys_employee (org_id, top_dept_id, state);

alter table sys_refresh_token add column if not exists platform varchar(32);
alter table sys_refresh_token add column if not exists employee_id uuid;
alter table sys_refresh_token add column if not exists org_id uuid;
alter table sys_refresh_token add column if not exists top_dept_id uuid;
alter table sys_refresh_token add column if not exists dept_id uuid;
