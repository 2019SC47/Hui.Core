-- ERP 第一阶段 PostgreSQL 总览。E1/E2A 已拆为 066/068 DbInit 脚本；本文件其余表仍是评审草案。
-- UUID v7 由应用 IdGenerator.New() 生成；跨表与跨组织关系由应用服务验证。

create table erp_project (
    id uuid primary key,
    org_id uuid not null,
    project_no varchar(50) not null,
    name varchar(200) not null,
    manager_user_id uuid null,
    start_date date null,
    end_date date null,
    enabled boolean not null default true,
    description varchar(1000) null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_project_no unique (org_id, project_no),
    constraint ck_erp_project_dates check (end_date is null or start_date is null or end_date >= start_date)
);

create table erp_supplier (
    id uuid primary key,
    org_id uuid not null,
    code varchar(50) not null,
    name varchar(200) not null,
    short_name varchar(100) null,
    contact_name varchar(100) null,
    phone varchar(50) null,
    email varchar(200) null,
    address varchar(500) null,
    tax_no varchar(100) null,
    payment_terms varchar(500) null,
    enabled boolean not null default true,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_supplier_code unique (org_id, code)
);

create table erp_customer (
    id uuid primary key,
    org_id uuid not null,
    code varchar(50) not null,
    name varchar(200) not null,
    contact_name varchar(100) null,
    phone varchar(50) null,
    email varchar(200) null,
    address varchar(500) null,
    enabled boolean not null default true,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_customer_code unique (org_id, code)
);

create table erp_uom (
    id uuid primary key,
    code varchar(30) not null unique,
    name varchar(100) not null,
    precision_digits smallint not null default 4,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint ck_erp_uom_precision check (precision_digits between 0 and 4)
);

create table erp_currency (
    id uuid primary key,
    code varchar(3) not null unique,
    name varchar(100) not null,
    decimal_digits smallint not null default 2,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint ck_erp_currency_digits check (decimal_digits between 0 and 4)
);

create table erp_material_category (
    id uuid primary key,
    org_id uuid not null,
    parent_id uuid null,
    code varchar(50) not null,
    name varchar(100) not null,
    sort integer not null default 0,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_material_category_code unique (org_id, code)
);
create index ix_erp_material_category_tree on erp_material_category (org_id, parent_id, sort);

create table erp_material (
    id uuid primary key,
    org_id uuid not null,
    code varchar(50) not null,
    name varchar(200) not null,
    specification varchar(300) null,
    model varchar(200) null,
    category_id uuid null,
    base_uom_id uuid not null,
    stock_managed boolean not null default true,
    safety_stock numeric(18,4) not null default 0,
    enabled boolean not null default true,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_material_code unique (org_id, code),
    constraint ck_erp_material_safety check (safety_stock >= 0)
);
create index ix_erp_material_category on erp_material (org_id, category_id, enabled);

create table erp_warehouse (
    id uuid primary key,
    org_id uuid not null,
    code varchar(50) not null,
    name varchar(150) not null,
    manager_user_id uuid null,
    address varchar(500) null,
    enabled boolean not null default true,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_warehouse_code unique (org_id, code)
);

create table erp_purchase_request (
    id uuid primary key,
    org_id uuid not null,
    request_no varchar(50) not null,
    project_id uuid null,
    applicant_user_id uuid not null,
    department_id uuid null,
    request_date date not null,
    reason varchar(1000) not null,
    status varchar(30) not null default 'DRAFT',
    revision integer not null default 0,
    submitted_at timestamptz null,
    approved_at timestamptz null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_purchase_request_no unique (org_id, request_no),
    constraint ck_erp_purchase_request_status check (status in ('DRAFT','PENDING_APPROVAL','RETURNED','APPROVED','REJECTED','TERMINATED','CLOSED','CANCELED'))
);
create index ix_erp_purchase_request_list on erp_purchase_request (org_id, status, created_at desc);

create table erp_purchase_request_item (
    id uuid primary key,
    request_id uuid not null,
    line_no integer not null,
    material_id uuid not null,
    material_name varchar(200) not null,
    specification varchar(300) null,
    uom_id uuid not null,
    quantity numeric(18,4) not null,
    required_date date not null,
    remark varchar(500) null,
    constraint uk_erp_purchase_request_line unique (request_id, line_no),
    constraint ck_erp_purchase_request_qty check (quantity > 0)
);
create index ix_erp_purchase_request_item_material on erp_purchase_request_item (material_id, request_id);

create table erp_inquiry (
    id uuid primary key,
    org_id uuid not null,
    inquiry_no varchar(50) not null,
    project_id uuid null,
    title varchar(200) not null,
    quote_deadline_at timestamptz null,
    status varchar(30) not null default 'DRAFT',
    published_at timestamptz null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_inquiry_no unique (org_id, inquiry_no),
    constraint ck_erp_inquiry_status check (status in ('DRAFT','PUBLISHED','CLOSED','CANCELED'))
);
create index ix_erp_inquiry_list on erp_inquiry (org_id, status, created_at desc);

create table erp_inquiry_item (
    id uuid primary key,
    inquiry_id uuid not null,
    line_no integer not null,
    material_id uuid not null,
    uom_id uuid not null,
    quantity numeric(18,4) not null,
    required_date date null,
    remark varchar(500) null,
    constraint uk_erp_inquiry_line unique (inquiry_id, line_no),
    constraint ck_erp_inquiry_qty check (quantity > 0)
);

create table erp_supplier_quotation (
    id uuid primary key,
    org_id uuid not null,
    quotation_no varchar(50) not null,
    inquiry_id uuid not null,
    supplier_id uuid not null,
    currency_id uuid not null,
    valid_until date null,
    status varchar(30) not null default 'DRAFT',
    submitted_at timestamptz null,
    entered_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_quotation_no unique (org_id, quotation_no),
    constraint uk_erp_quotation_supplier unique (inquiry_id, supplier_id),
    constraint ck_erp_quotation_status check (status in ('DRAFT','SUBMITTED','CLOSED','CANCELED'))
);
create index ix_erp_quotation_inquiry on erp_supplier_quotation (inquiry_id, status);

create table erp_supplier_quotation_item (
    id uuid primary key,
    quotation_id uuid not null,
    inquiry_item_id uuid not null,
    quantity numeric(18,4) not null,
    unit_price numeric(20,4) not null,
    tax_rate numeric(7,4) not null default 0,
    delivery_date date null,
    remark varchar(500) null,
    constraint uk_erp_quotation_item unique (quotation_id, inquiry_item_id),
    constraint ck_erp_quotation_item_qty check (quantity > 0),
    constraint ck_erp_quotation_item_price check (unit_price >= 0 and tax_rate >= 0 and tax_rate <= 1)
);
create index ix_erp_quotation_item_inquiry on erp_supplier_quotation_item (inquiry_item_id);

create table erp_purchase_order (
    id uuid primary key,
    org_id uuid not null,
    order_no varchar(50) not null,
    project_id uuid null,
    supplier_id uuid not null,
    supplier_name varchar(200) not null,
    currency_id uuid not null,
    order_date date not null,
    expected_date date null,
    direct_purchase_reason varchar(1000) null,
    status varchar(30) not null default 'DRAFT',
    revision integer not null default 0,
    submitted_at timestamptz null,
    approved_at timestamptz null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_purchase_order_no unique (org_id, order_no),
    constraint ck_erp_purchase_order_status check (status in ('DRAFT','PENDING_APPROVAL','RETURNED','REJECTED','TERMINATED','OPEN','PARTIALLY_RECEIVED','RECEIVED','CLOSED','CANCELED'))
);
create index ix_erp_purchase_order_list on erp_purchase_order (org_id, status, order_date desc);
create index ix_erp_purchase_order_supplier on erp_purchase_order (org_id, supplier_id, order_date desc);

create table erp_purchase_order_item (
    id uuid primary key,
    order_id uuid not null,
    line_no integer not null,
    material_id uuid not null,
    material_name varchar(200) not null,
    specification varchar(300) null,
    uom_id uuid not null,
    ordered_qty numeric(18,4) not null,
    received_qty numeric(18,4) not null default 0,
    unit_price numeric(20,4) not null,
    tax_rate numeric(7,4) not null default 0,
    expected_date date null,
    remark varchar(500) null,
    constraint uk_erp_purchase_order_line unique (order_id, line_no),
    constraint ck_erp_purchase_order_item_qty check (ordered_qty > 0 and received_qty >= 0 and received_qty <= ordered_qty),
    constraint ck_erp_purchase_order_item_price check (unit_price >= 0 and tax_rate >= 0 and tax_rate <= 1)
);

create table erp_receipt (
    id uuid primary key,
    org_id uuid not null,
    receipt_no varchar(50) not null,
    order_id uuid not null,
    warehouse_id uuid not null,
    supplier_delivery_no varchar(100) null,
    arrival_at timestamptz not null,
    status varchar(30) not null default 'DRAFT',
    confirmed_by uuid null,
    confirmed_at timestamptz null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_receipt_no unique (org_id, receipt_no),
    constraint ck_erp_receipt_status check (status in ('DRAFT','CONFIRMED','CANCELED'))
);
create index ix_erp_receipt_order on erp_receipt (order_id, status, arrival_at desc);

create table erp_receipt_item (
    id uuid primary key,
    receipt_id uuid not null,
    line_no integer not null,
    order_item_id uuid not null,
    accepted_qty numeric(18,4) not null,
    stocked_qty numeric(18,4) not null default 0,
    remark varchar(500) null,
    constraint uk_erp_receipt_line unique (receipt_id, line_no),
    constraint uk_erp_receipt_order_item unique (receipt_id, order_item_id),
    constraint ck_erp_receipt_item_qty check (accepted_qty > 0 and stocked_qty >= 0 and stocked_qty <= accepted_qty)
);
create index ix_erp_receipt_item_order on erp_receipt_item (order_item_id);

create table erp_stock_document (
    id uuid primary key,
    org_id uuid not null,
    document_no varchar(50) not null,
    document_type varchar(30) not null,
    source_warehouse_id uuid null,
    target_warehouse_id uuid null,
    reason varchar(1000) null,
    status varchar(20) not null default 'DRAFT',
    posted_by uuid null,
    posted_at timestamptz null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_stock_document_no unique (org_id, document_no),
    constraint ck_erp_stock_document_type check (document_type in ('PURCHASE_IN','OTHER_IN','ISSUE_OUT','OTHER_OUT','TRANSFER','ADJUST_IN','ADJUST_OUT')),
    constraint ck_erp_stock_document_status check (status in ('DRAFT','POSTED','CANCELED'))
);
create index ix_erp_stock_document_list on erp_stock_document (org_id, document_type, status, created_at desc);

create table erp_stock_document_item (
    id uuid primary key,
    document_id uuid not null,
    line_no integer not null,
    material_id uuid not null,
    uom_id uuid not null,
    quantity numeric(18,4) not null,
    receipt_item_id uuid null,
    remark varchar(500) null,
    constraint uk_erp_stock_document_line unique (document_id, line_no),
    constraint ck_erp_stock_document_qty check (quantity > 0)
);
create index ix_erp_stock_document_receipt on erp_stock_document_item (receipt_item_id);

create table erp_stock_balance (
    id uuid primary key,
    org_id uuid not null,
    warehouse_id uuid not null,
    material_id uuid not null,
    on_hand_qty numeric(18,4) not null default 0,
    updated_at timestamptz not null,
    constraint uk_erp_stock_balance_dimension unique (org_id, warehouse_id, material_id),
    constraint ck_erp_stock_balance_qty check (on_hand_qty >= 0)
);

create table erp_stock_transaction (
    id uuid primary key,
    org_id uuid not null,
    document_item_id uuid not null,
    leg varchar(10) not null,
    warehouse_id uuid not null,
    material_id uuid not null,
    quantity_delta numeric(18,4) not null,
    balance_after numeric(18,4) not null,
    posted_at timestamptz not null,
    constraint uk_erp_stock_transaction_leg unique (document_item_id, leg),
    constraint ck_erp_stock_transaction_leg check (leg in ('IN','OUT')),
    constraint ck_erp_stock_transaction_qty check (quantity_delta <> 0 and balance_after >= 0)
);
create index ix_erp_stock_transaction_ledger on erp_stock_transaction (org_id, warehouse_id, material_id, posted_at, id);

create table erp_payable (
    id uuid primary key,
    org_id uuid not null,
    source_stock_document_item_id uuid not null unique,
    order_id uuid not null,
    order_item_id uuid not null,
    supplier_id uuid not null,
    currency_id uuid not null,
    quantity numeric(18,4) not null,
    unit_price numeric(20,4) not null,
    amount numeric(20,4) not null,
    requested_amount numeric(20,4) not null default 0,
    paid_amount numeric(20,4) not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint ck_erp_payable_amount check (quantity > 0 and unit_price >= 0 and amount >= 0 and requested_amount >= 0 and paid_amount >= 0 and requested_amount + paid_amount <= amount)
);
create index ix_erp_payable_supplier on erp_payable (org_id, supplier_id, created_at desc);

create table erp_payment_request (
    id uuid primary key,
    org_id uuid not null,
    request_no varchar(50) not null,
    supplier_id uuid not null,
    currency_id uuid not null,
    applicant_user_id uuid not null,
    department_id uuid null,
    reason varchar(1000) not null,
    total_amount numeric(20,4) not null,
    status varchar(30) not null default 'DRAFT',
    revision integer not null default 0,
    submitted_at timestamptz null,
    approved_at timestamptz null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_payment_request_no unique (org_id, request_no),
    constraint ck_erp_payment_request_amount check (total_amount > 0),
    constraint ck_erp_payment_request_status check (status in ('DRAFT','PENDING_APPROVAL','RETURNED','APPROVED','REJECTED','TERMINATED','CANCELED'))
);
create index ix_erp_payment_request_list on erp_payment_request (org_id, status, created_at desc);

create table erp_payment_request_item (
    id uuid primary key,
    payment_request_id uuid not null,
    line_no integer not null,
    payable_id uuid not null,
    amount numeric(20,4) not null,
    constraint uk_erp_payment_request_line unique (payment_request_id, line_no),
    constraint uk_erp_payment_request_payable unique (payment_request_id, payable_id),
    constraint ck_erp_payment_request_item_amount check (amount > 0)
);
create index ix_erp_payment_request_item_payable on erp_payment_request_item (payable_id);

-- 只记录直接业务边；主单与明细状态仍以各自业务表为准。
create table erp_document_relation (
    id uuid primary key,
    org_id uuid not null,
    source_document_type varchar(50) not null,
    source_document_id uuid not null,
    source_document_no varchar(50) not null,
    source_node_type varchar(60) not null,
    source_node_id uuid not null,
    source_line_no integer null,
    target_document_type varchar(50) not null,
    target_document_id uuid not null,
    target_document_no varchar(50) not null,
    target_node_type varchar(60) not null,
    target_node_id uuid not null,
    target_line_no integer null,
    link_type varchar(30) not null,
    related_qty numeric(18,4) null,
    related_amount numeric(20,4) null,
    currency_id uuid null,
    created_by uuid not null,
    created_at timestamptz not null,
    effective_at timestamptz null,
    voided_by uuid null,
    voided_at timestamptz null,
    void_reason varchar(500) null,
    constraint ck_erp_document_relation_link check (link_type in ('DERIVED_FROM','FULFILLS','ACCRUES','APPLIES')),
    constraint ck_erp_document_relation_qty check (related_qty is null or related_qty > 0),
    constraint ck_erp_document_relation_amount check (related_amount is null or related_amount >= 0),
    constraint ck_erp_document_relation_currency check (related_amount is null or currency_id is not null),
    constraint ck_erp_document_relation_nodes check (source_node_type <> target_node_type or source_node_id <> target_node_id)
);
create unique index uk_erp_document_relation_active_edge
    on erp_document_relation (org_id, source_node_type, source_node_id, target_node_type, target_node_id, link_type)
    where voided_at is null;
create index ix_erp_document_relation_source_document
    on erp_document_relation (org_id, source_document_type, source_document_id) where effective_at is not null and voided_at is null;
create index ix_erp_document_relation_target_document
    on erp_document_relation (org_id, target_document_type, target_document_id) where effective_at is not null and voided_at is null;
create index ix_erp_document_relation_source_node
    on erp_document_relation (org_id, source_node_type, source_node_id) where effective_at is not null and voided_at is null;
create index ix_erp_document_relation_target_node
    on erp_document_relation (org_id, target_node_type, target_node_id) where effective_at is not null and voided_at is null;
create index ix_erp_document_relation_planned_target
    on erp_document_relation (org_id, target_document_id) where effective_at is null and voided_at is null;
create index ix_erp_document_relation_active_source_document
    on erp_document_relation (org_id, source_document_id) where voided_at is null;
