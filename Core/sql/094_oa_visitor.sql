-- OA 访客申请：审批结果与实际到访 / 离开事实分离。
create table oa_visitor_request (
    id uuid primary key,
    org_id uuid not null,
    request_no varchar(40) not null,
    applicant_user_id uuid not null,
    employee_id uuid not null,
    department_id uuid not null,
    visitor_name varchar(100) not null,
    contact varchar(100) null,
    host_employee_id uuid not null,
    start_at timestamptz not null,
    end_at timestamptz not null,
    purpose varchar(500) not null,
    status smallint not null default 0,
    execution_status varchar(20) not null default 'PENDING',
    workflow_instance_id uuid null,
    submitted_at timestamptz null,
    approved_at timestamptz null,
    canceled_at timestamptz null,
    arrived_at timestamptz null,
    arrived_by_user_id uuid null,
    arrive_command_id uuid null,
    left_at timestamptz null,
    left_by_user_id uuid null,
    leave_command_id uuid null,
    revision integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create unique index uk_oa_visitor_request_no on oa_visitor_request(org_id, request_no);
create unique index uk_oa_visitor_arrive_command on oa_visitor_request(org_id, arrive_command_id) where arrive_command_id is not null;
create unique index uk_oa_visitor_leave_command on oa_visitor_request(org_id, leave_command_id) where leave_command_id is not null;
create index ix_oa_visitor_applicant on oa_visitor_request(org_id, applicant_user_id, status, created_at desc);
create index ix_oa_visitor_host on oa_visitor_request(org_id, host_employee_id, start_at, end_at);
create index ix_oa_visitor_manage on oa_visitor_request(org_id, status, execution_status, start_at desc);
