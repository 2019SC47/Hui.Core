-- WorkItem claim state is stored on the work item so one item cannot be claimed by different candidate assignments.

alter table sys_work_item
    add column if not exists claimed_by uuid null;

alter table sys_work_item
    add column if not exists claimed_at timestamptz null;

create index if not exists ix_sys_work_item_open_claim
    on sys_work_item (org_id, claimed_by, priority_weight, due_at, created_at desc)
    where status = 'open';
