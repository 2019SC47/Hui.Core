-- OA 车辆申请与调度：审批申请、资源占用和实际出归车事实分离。
create table oa_vehicle (
    id uuid primary key,
    org_id uuid not null,
    plate_no varchar(30) not null,
    name varchar(100) not null,
    capacity integer not null,
    enabled boolean not null default true,
    revision integer not null default 0,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null
);
create unique index uk_oa_vehicle_plate on oa_vehicle(org_id, plate_no);
create index ix_oa_vehicle_scope on oa_vehicle(org_id, enabled, plate_no);

create table oa_resource_booking (
    id uuid primary key,
    org_id uuid not null,
    resource_type varchar(32) not null,
    resource_id uuid not null,
    biz_type varchar(64) not null,
    biz_id uuid not null,
    start_at timestamptz not null,
    end_at timestamptz not null,
    status varchar(20) not null default 'HELD',
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create unique index uk_oa_resource_booking_biz on oa_resource_booking(biz_type, biz_id, resource_type, resource_id);
create index ix_oa_resource_booking_resource on oa_resource_booking(org_id, resource_type, resource_id, status, start_at, end_at);

create table oa_vehicle_request (
    id uuid primary key,
    org_id uuid not null,
    request_no varchar(40) not null,
    applicant_user_id uuid not null,
    employee_id uuid not null,
    department_id uuid not null,
    vehicle_id uuid null,
    start_at timestamptz not null,
    end_at timestamptz not null,
    destination varchar(300) not null,
    passenger_count integer not null,
    purpose varchar(1000) not null,
    booking_id uuid null,
    status smallint not null default 0,
    workflow_instance_id uuid null,
    submitted_at timestamptz null,
    approved_at timestamptz null,
    canceled_at timestamptz null,
    revision integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create unique index uk_oa_vehicle_request_no on oa_vehicle_request(org_id, request_no);
create index ix_oa_vehicle_request_applicant on oa_vehicle_request(org_id, applicant_user_id, status, created_at desc);
create index ix_oa_vehicle_request_vehicle on oa_vehicle_request(org_id, vehicle_id, start_at, end_at);

create table oa_vehicle_dispatch (
    id uuid primary key,
    org_id uuid not null,
    request_id uuid not null,
    vehicle_id uuid not null,
    driver_employee_id uuid not null,
    booking_id uuid not null,
    departed_at timestamptz null,
    returned_at timestamptz null,
    start_km numeric(12,2) null,
    end_km numeric(12,2) null,
    status varchar(20) not null default 'ASSIGNED',
    assign_command_id uuid not null,
    depart_command_id uuid null,
    return_command_id uuid null,
    revision integer not null default 0,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create unique index uk_oa_vehicle_dispatch_request on oa_vehicle_dispatch(request_id);
create unique index uk_oa_vehicle_dispatch_booking on oa_vehicle_dispatch(booking_id);
create unique index uk_oa_vehicle_assign_command on oa_vehicle_dispatch(org_id, assign_command_id);
create unique index uk_oa_vehicle_depart_command on oa_vehicle_dispatch(org_id, depart_command_id) where depart_command_id is not null;
create unique index uk_oa_vehicle_return_command on oa_vehicle_dispatch(org_id, return_command_id) where return_command_id is not null;
create index ix_oa_vehicle_dispatch_vehicle on oa_vehicle_dispatch(org_id, vehicle_id, status, created_at desc);
