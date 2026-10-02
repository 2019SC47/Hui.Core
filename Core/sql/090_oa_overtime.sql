-- OA 加班申请：独立于请假 / 出差，审批结果不直接代表考勤或薪资结算。
create table oa_overtime_request (
    id uuid primary key,
    org_id uuid not null,
    request_no varchar(40) not null,
    applicant_user_id uuid not null,
    employee_id uuid not null,
    department_id uuid not null,
    start_at timestamptz not null,
    end_at timestamptz not null,
    duration_minutes integer not null,
    settlement_type varchar(20) not null,
    reason varchar(1000) not null,
    status smallint not null default 0,
    workflow_instance_id uuid null,
    submitted_at timestamptz null,
    approved_at timestamptz null,
    canceled_at timestamptz null,
    revision integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create unique index uk_oa_overtime_request_no on oa_overtime_request(org_id, request_no);
create index ix_oa_overtime_request_applicant on oa_overtime_request(org_id, applicant_user_id, status, created_at desc);
create index ix_oa_overtime_request_manage on oa_overtime_request(org_id, status, created_at desc);
