-- ERP E2A procurement drafts and document source allocations. Purchase-order approval requires Workflow V2 Runtime.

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

with menu_data(system_code, parent_code, code, name, route, component, sort) as (
    values
        ('admin', 'erp.home', 'erp.purchase.request', '采购请购', 'erp/purchase/request', 'erp/purchase/Request', 100),
        ('admin', 'erp.home', 'erp.purchase.inquiry', '询价', 'erp/purchase/inquiry', 'erp/purchase/Inquiry', 110),
        ('admin', 'erp.home', 'erp.purchase.quotation', '供应商报价', 'erp/purchase/quotation', 'erp/purchase/Quotation', 120),
        ('admin', 'erp.home', 'erp.purchase.order', '采购订单', 'erp/purchase/order', 'erp/purchase/Order', 130),
        ('extjs', 'erp.home', 'erp.purchase.request', '采购请购', 'erp/purchase/request', 'erp/purchase/Request', 100),
        ('extjs', 'erp.home', 'erp.purchase.inquiry', '询价', 'erp/purchase/inquiry', 'erp/purchase/Inquiry', 110),
        ('extjs', 'erp.home', 'erp.purchase.quotation', '供应商报价', 'erp/purchase/quotation', 'erp/purchase/Quotation', 120),
        ('extjs', 'erp.home', 'erp.purchase.order', '采购订单', 'erp/purchase/order', 'erp/purchase/Order', 130)
), resolved as (
    select d.*, md5('aster.menu.' || d.system_code || '.' || d.code)::uuid as id,
           md5('aster.menu.' || d.system_code || '.' || d.parent_code)::uuid as parent_id
    from menu_data d
)
insert into sys_menu(id, parent_id, system_code, business_system_code, code, permission_code,
                     name, route, component, icon, sort, visible, enabled, created_at)
select id, parent_id, system_code, 'erp', code, code, name, route, component,
       'iconfont icon-apps', sort, true, true, now()
from resolved
on conflict (system_code, code) do update
set parent_id = excluded.parent_id,
    business_system_code = excluded.business_system_code,
    permission_code = excluded.permission_code,
    name = excluded.name,
    route = excluded.route,
    component = excluded.component,
    icon = excluded.icon,
    sort = excluded.sort,
    visible = excluded.visible,
    enabled = excluded.enabled,
    updated_at = now();

