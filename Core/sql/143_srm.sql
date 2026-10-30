create table if not exists srm_qualification (
    id uuid primary key,
    org_id uuid not null,
    supplier_id uuid not null,
    supplier_code varchar(50) not null,
    supplier_name varchar(200) not null,
    category varchar(50) not null check (length(trim(category)) > 0),
    name varchar(200) not null check (length(trim(name)) > 0),
    status varchar(20) not null check (status in ('active')),
    effective_from timestamptz not null,
    valid_until timestamptz,
    remark varchar(500),
    command_id uuid not null,
    content_hash varchar(64) not null,
    revision integer not null check (revision > 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_srm_qualification_name unique (org_id, supplier_id, name),
    constraint uk_srm_qualification_command unique (org_id, command_id)
);
create index if not exists ix_srm_qualification_org_updated on srm_qualification (org_id, updated_at desc, id);
create index if not exists ix_srm_qualification_supplier on srm_qualification (org_id, supplier_id);

create table if not exists srm_qualification_attachment (
    id uuid primary key,
    org_id uuid not null,
    qualification_id uuid not null,
    file_id uuid not null,
    file_name varchar(500) not null,
    file_size bigint not null check (file_size >= 0),
    sort_order integer not null check (sort_order >= 0),
    constraint uk_srm_qualification_attachment_file unique (qualification_id, file_id),
    constraint uk_srm_qualification_attachment_sort unique (qualification_id, sort_order)
);
create index if not exists ix_srm_qualification_attachment_qual on srm_qualification_attachment (qualification_id, sort_order);
create index if not exists ix_srm_qualification_attachment_org on srm_qualification_attachment (org_id);

create table if not exists srm_review_draft (
    id uuid primary key,
    org_id uuid not null,
    supplier_id uuid not null,
    supplier_code varchar(50) not null,
    supplier_name varchar(200) not null,
    reviewer_user_id uuid not null,
    summary varchar(2000) not null check (length(trim(summary)) > 0),
    conclusion varchar(20),
    revision integer not null check (revision >= 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_srm_review_draft_supplier unique (org_id, supplier_id),
    constraint uk_srm_review_draft_conclusion check (conclusion is null or conclusion in ('approved', 'rejected'))
);
create index if not exists ix_srm_review_draft_org_updated on srm_review_draft (org_id, updated_at desc, id);
