-- Unified work-item projection for high-performance personal todo queries.

create table if not exists sys_work_item (
    id uuid primary key,
    source varchar(64) not null,
    source_item_id varchar(128) not null,
    org_id uuid null,
    business_system_code varchar(64) not null,
    required_permission_code varchar(128) null,
    biz_type varchar(128) not null,
    biz_id varchar(128) not null,
    context_type varchar(128) null,
    context_id varchar(128) null,
    context_code varchar(128) null,
    context_name varchar(255) null,
    kind varchar(32) not null,
    title varchar(255) not null,
    summary text null,
    action_label varchar(64) not null,
    actions jsonb null,
    priority varchar(16) not null,
    priority_weight integer not null,
    status varchar(16) not null,
    source_revision integer null,
    metadata jsonb null,
    due_at timestamptz null,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    closed_at timestamptz null
);

create unique index if not exists uk_sys_work_item_source
    on sys_work_item (source, source_item_id);
create index if not exists ix_sys_work_item_personal_query
    on sys_work_item (status, org_id, business_system_code, kind, priority_weight, due_at, created_at desc, id desc);
create index if not exists ix_sys_work_item_source_status
    on sys_work_item (source, status);

create table if not exists sys_work_item_assignment (
    id uuid primary key,
    work_item_id uuid not null,
    assignee_type varchar(32) not null,
    assignee_id uuid null,
    assignee_code varchar(128) null,
    org_id uuid null,
    handle_mode varchar(32) not null,
    claimed_by uuid null,
    claimed_at timestamptz null,
    metadata jsonb null,
    created_at timestamptz not null
);

create index if not exists ix_sys_work_item_assignment_user
    on sys_work_item_assignment (assignee_type, assignee_id, org_id, work_item_id);
create index if not exists ix_sys_work_item_assignment_role
    on sys_work_item_assignment (assignee_type, assignee_code, org_id, work_item_id);
create index if not exists ix_sys_work_item_assignment_item
    on sys_work_item_assignment (work_item_id);
create unique index if not exists uk_sys_work_item_assignment_user
    on sys_work_item_assignment (work_item_id, assignee_type, assignee_id, coalesce(org_id, '00000000-0000-0000-0000-000000000000'::uuid))
    where assignee_id is not null and assignee_code is null;
create unique index if not exists uk_sys_work_item_assignment_code
    on sys_work_item_assignment (work_item_id, assignee_type, assignee_code, coalesce(org_id, '00000000-0000-0000-0000-000000000000'::uuid))
    where assignee_code is not null and assignee_id is null;

insert into sys_work_item
    (id, source, source_item_id, org_id, business_system_code, biz_type, biz_id,
     context_type, context_id, context_code, context_name, kind, title, summary,
     action_label, actions, priority, priority_weight, status, source_revision,
     due_at, created_at, updated_at)
select gen_random_uuid(),
       'workflow',
       task.id::text,
       instance.org_id,
       instance.business_system_code,
       instance.biz_type,
       instance.biz_id,
       'workflow.instance',
       instance.id::text,
       instance.instance_no,
       instance.instance_no,
       'approval',
       instance.title,
       coalesce(instance.current_summary, task.task_name),
       '待' || task.task_name,
       '[{"Code":"workflow.task.open","Label":"办理审批","Behavior":"navigate","IsPrimary":true,"Enabled":true,"RequiresClaim":false},{"Code":"workflow.approve","Label":"同意","Behavior":"command","IsPrimary":false,"Enabled":true,"RequiresClaim":false},{"Code":"workflow.reject","Label":"驳回","Behavior":"command","IsPrimary":false,"Enabled":true,"RequiresClaim":false}]'::jsonb,
       case when lower(instance.priority) in ('urgent', 'critical') then 'urgent'
            when lower(instance.priority) = 'high' then 'high'
            when lower(instance.priority) = 'low' then 'low'
            else 'normal' end,
       case when lower(instance.priority) in ('urgent', 'critical') then 0
            when lower(instance.priority) = 'high' then 1
            when lower(instance.priority) = 'low' then 3
            else 2 end,
       'open',
       null,
       task.due_at,
       task.created_at,
       now()
from wf_task task
join wf_instance instance on instance.id = task.instance_id
where task.status = 'pending'
  and instance.status = 'running'
on conflict (source, source_item_id) do nothing;

insert into sys_work_item_assignment
    (id, work_item_id, assignee_type, assignee_id, assignee_code, org_id, handle_mode, created_at)
select gen_random_uuid(),
       work_item.id,
       'user',
       actor.user_id,
       null,
       instance.org_id,
       case when task.approval_mode = 'any' then 'shared-any' else 'dedicated' end,
       now()
from wf_task_actor actor
join wf_task task on task.id = actor.task_id
join wf_instance instance on instance.id = task.instance_id
join sys_work_item work_item on work_item.source = 'workflow' and work_item.source_item_id = task.id::text
where actor.status = 'pending'
  and task.status = 'pending'
  and instance.status = 'running'
on conflict do nothing;

insert into sys_work_item
    (id, source, source_item_id, org_id, business_system_code, biz_type, biz_id,
     context_type, context_id, context_code, context_name, kind, title, summary,
     action_label, actions, priority, priority_weight, status, source_revision,
     due_at, created_at, updated_at)
select gen_random_uuid(),
       'oa-task',
       task.id::text,
       task.org_id,
       'oa',
       'oa.project.task',
       task.id::text,
       'oa.project',
       project.id::text,
       project.code,
       project.name,
       'task',
       task.title,
       task.description,
       '待完成',
       '[{"Code":"oa.task.complete","Label":"完成任务","Behavior":"command","IsPrimary":true,"Enabled":true,"RequiresClaim":false}]'::jsonb,
       case when task.due_at is not null and task.due_at < now() then 'urgent'
            when task.due_at is not null and task.due_at <= now() + interval '3 days' then 'high'
            else 'normal' end,
       case when task.due_at is not null and task.due_at < now() then 0
            when task.due_at is not null and task.due_at <= now() + interval '3 days' then 1
            else 2 end,
       'open',
       task.revision,
       task.due_at,
       task.created_at,
       now()
from oa_task task
join oa_project project on project.id = task.project_id
where task.status = 'TODO'
  and task.assignee_user_id is not null
  and project.status = 'ACTIVE'
on conflict (source, source_item_id) do nothing;

insert into sys_work_item_assignment
    (id, work_item_id, assignee_type, assignee_id, assignee_code, org_id, handle_mode, created_at)
select gen_random_uuid(),
       work_item.id,
       'user',
       task.assignee_user_id,
       null,
       task.org_id,
       'dedicated',
       now()
from oa_task task
join oa_project project on project.id = task.project_id
join sys_work_item work_item on work_item.source = 'oa-task' and work_item.source_item_id = task.id::text
where task.status = 'TODO'
  and task.assignee_user_id is not null
  and project.status = 'ACTIVE'
on conflict do nothing;
