create table if not exists oa_notice (
    id uuid primary key,
    title varchar(200) not null,
    content text not null,
    notice_type varchar(30) not null,
    status smallint not null default 0,
    is_top boolean not null default false,
    publish_at timestamptz null,
    expire_at timestamptz null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index if not exists ix_oa_notice_publish on oa_notice (status, is_top desc, publish_at desc, created_at desc);

create table if not exists oa_notice_target (
    id uuid primary key,
    notice_id uuid not null,
    target_type varchar(20) not null,
    target_id uuid null
);

create index if not exists ix_oa_notice_target_notice on oa_notice_target (notice_id, target_type, target_id);

create table if not exists oa_notice_read (
    id uuid primary key,
    notice_id uuid not null,
    user_id uuid not null,
    read_at timestamptz not null,
    constraint uk_oa_notice_read unique (notice_id, user_id)
);

create table if not exists oa_schedule (
    id uuid primary key,
    user_id uuid not null,
    title varchar(200) not null,
    description varchar(1000) null,
    start_at timestamptz not null,
    end_at timestamptz not null,
    is_all_day boolean not null default false,
    schedule_type varchar(30) not null default 'WORK',
    remind_at timestamptz null,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index if not exists ix_oa_schedule_user_time on oa_schedule (user_id, start_at, end_at);

create table if not exists oa_meeting_room (
    id uuid primary key,
    name varchar(100) not null,
    location varchar(200) not null,
    capacity integer not null default 0,
    equipment varchar(1000) null,
    description varchar(1000) null,
    enabled boolean not null default true,
    sort integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create table if not exists oa_meeting (
    id uuid primary key,
    title varchar(200) not null,
    organizer_user_id uuid not null,
    room_id uuid null,
    start_at timestamptz not null,
    end_at timestamptz not null,
    description varchar(2000) null,
    status smallint not null default 0,
    minutes text null,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index if not exists ix_oa_meeting_room_time on oa_meeting (room_id, start_at, end_at, status);
create index if not exists ix_oa_meeting_organizer on oa_meeting (organizer_user_id, start_at desc);

create table if not exists oa_meeting_member (
    id uuid primary key,
    meeting_id uuid not null,
    user_id uuid not null,
    member_type varchar(20) not null,
    attendance_status smallint not null default 0,
    constraint uk_oa_meeting_member unique (meeting_id, user_id)
);

create index if not exists ix_oa_meeting_member_user on oa_meeting_member (user_id, meeting_id);

create table if not exists oa_leave_request (
    id uuid primary key,
    request_no varchar(40) not null,
    applicant_user_id uuid not null,
    department_id uuid null,
    leave_type varchar(30) not null,
    start_at timestamptz not null,
    end_at timestamptz not null,
    duration_hours numeric(10,2) not null,
    reason varchar(1000) not null,
    status smallint not null default 0,
    workflow_instance_id uuid null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    approved_at timestamptz null,
    canceled_at timestamptz null,
    constraint uk_oa_leave_request_no unique (request_no)
);

create index if not exists ix_oa_leave_user_status on oa_leave_request (applicant_user_id, status, created_at desc);

create table if not exists oa_trip_request (
    id uuid primary key,
    request_no varchar(40) not null,
    applicant_user_id uuid not null,
    department_id uuid null,
    destination varchar(300) not null,
    start_at timestamptz not null,
    end_at timestamptz not null,
    reason varchar(1000) not null,
    estimated_amount numeric(18,2) not null default 0,
    status smallint not null default 0,
    workflow_instance_id uuid null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    approved_at timestamptz null,
    canceled_at timestamptz null,
    constraint uk_oa_trip_request_no unique (request_no)
);

create index if not exists ix_oa_trip_user_status on oa_trip_request (applicant_user_id, status, created_at desc);

create table if not exists oa_expense_request (
    id uuid primary key,
    request_no varchar(40) not null,
    applicant_user_id uuid not null,
    department_id uuid null,
    expense_type varchar(30) not null,
    total_amount numeric(18,2) not null default 0,
    reason varchar(1000) not null,
    status smallint not null default 0,
    workflow_instance_id uuid null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    approved_at timestamptz null,
    canceled_at timestamptz null,
    constraint uk_oa_expense_request_no unique (request_no)
);

create index if not exists ix_oa_expense_user_status on oa_expense_request (applicant_user_id, status, created_at desc);

create table if not exists oa_expense_item (
    id uuid primary key,
    request_id uuid not null,
    expense_date timestamptz not null,
    expense_type varchar(30) not null,
    amount numeric(18,2) not null,
    description varchar(500) null
);

create index if not exists ix_oa_expense_item_request on oa_expense_item (request_id, expense_date);
