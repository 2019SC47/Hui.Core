-- ERP RFQ supplier invitations and quotation version history.

alter table erp_inquiry
    add column if not exists revision integer not null default 0;

create table if not exists erp_inquiry_supplier (
    inquiry_id uuid not null,
    supplier_id uuid not null,
    invited_at timestamptz not null,
    response_status varchar(20) not null default 'INVITED',
    responded_at timestamptz null,
    response_reason varchar(1000) null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    primary key (inquiry_id, supplier_id)
);
create index if not exists ix_erp_inquiry_supplier_response
    on erp_inquiry_supplier (supplier_id, response_status, invited_at desc);

alter table erp_supplier_quotation
    add column if not exists version_no integer not null default 1,
    add column if not exists source varchar(20) not null default 'internal',
    add column if not exists supersedes_id uuid null,
    add column if not exists revision integer not null default 0,
    add column if not exists submitted_by uuid null;

alter table erp_supplier_quotation
    drop constraint if exists uk_erp_quotation_supplier;

create unique index if not exists uk_erp_quotation_supplier_version
    on erp_supplier_quotation (inquiry_id, supplier_id, version_no);
create unique index if not exists uk_erp_quotation_supplier_draft
    on erp_supplier_quotation (inquiry_id, supplier_id)
    where status = 'DRAFT';
create index if not exists ix_erp_quotation_supplier_history
    on erp_supplier_quotation (inquiry_id, supplier_id, version_no desc);

alter table erp_supplier_quotation
    drop constraint if exists ck_erp_quotation_status;
alter table erp_supplier_quotation
    add constraint ck_erp_quotation_status
    check (status in ('DRAFT','SUBMITTED','SUPERSEDED','CLOSED','CANCELED'));

insert into erp_inquiry_supplier(
    inquiry_id, supplier_id, invited_at, response_status,
    responded_at, response_reason, created_by, created_at, updated_at)
select q.inquiry_id,
       q.supplier_id,
       coalesce(i.published_at, q.created_at),
       case
           when q.status in ('SUBMITTED','SUPERSEDED') then 'RESPONDED'
           when q.status in ('CLOSED','CANCELED') then 'CLOSED'
           else 'INVITED'
       end,
       q.submitted_at,
       null,
       i.created_by,
       coalesce(i.published_at, q.created_at),
       q.updated_at
from erp_supplier_quotation q
join erp_inquiry i on i.id = q.inquiry_id
on conflict (inquiry_id, supplier_id) do nothing;
