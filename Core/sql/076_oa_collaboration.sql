-- OA 项目协作：项目成员边界与项目任务。
create table oa_project (
    id uuid primary key,
    org_id uuid not null,
    code varchar(50) not null,
    name varchar(200) not null,
    owner_user_id uuid not null,
    status varchar(20) not null default 'ACTIVE',
    start_date date null,
    end_date date null,
    revision integer not null default 0,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    unique(org_id, code),
    check(status in ('ACTIVE','CLOSED')),
    check(end_date is null or start_date is null or end_date >= start_date),
    check(revision >= 0)
);

create index ix_oa_project_org_status on oa_project(org_id, status, created_at desc);

create table oa_project_member (
    id uuid primary key,
    project_id uuid not null,
    user_id uuid not null,
    role varchar(20) not null default 'MEMBER',
    created_at timestamptz not null,
    unique(project_id, user_id),
    check(role in ('OWNER','MEMBER'))
);

create index ix_oa_project_member_user on oa_project_member(user_id, project_id);

create table oa_task (
    id uuid primary key,
    org_id uuid not null,
    project_id uuid not null,
    parent_id uuid null,
    title varchar(200) not null,
    description text null,
    assignee_user_id uuid null,
    due_at timestamptz null,
    status varchar(20) not null default 'TODO',
    revision integer not null default 0,
    complete_command_id uuid null,
    completed_by uuid null,
    completed_at timestamptz null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    check(status in ('TODO','DONE')),
    check(revision >= 0),
    check(parent_id is null or parent_id <> id)
);

create index ix_oa_task_project on oa_task(org_id, project_id, status, created_at desc);
create index ix_oa_task_assignee on oa_task(org_id, assignee_user_id, status, due_at);
create unique index uk_oa_task_complete_command on oa_task(org_id, complete_command_id)
    where complete_command_id is not null;
