create table if not exists contract_version_attachment (
    id uuid primary key,
    org_id uuid not null,
    contract_id uuid not null,
    version_id uuid not null,
    file_id uuid not null,
    file_name varchar(500) not null,
    file_size bigint not null check (file_size >= 0),
    sort_order integer not null check (sort_order >= 0),
    constraint uk_contract_version_attachment_file unique (version_id, file_id),
    constraint uk_contract_version_attachment_sort unique (version_id, sort_order)
);
create index if not exists ix_contract_version_attachment_version on contract_version_attachment (version_id, sort_order);
create index if not exists ix_contract_version_attachment_org on contract_version_attachment (org_id);
create index if not exists ix_contract_version_attachment_contract on contract_version_attachment (contract_id);

create table if not exists contract_partner_grant (
    id uuid primary key,
    org_id uuid not null,
    contract_id uuid not null,
    company_id uuid not null,
    company_name varchar(200) not null,
    status varchar(20) not null check (status in ('active', 'revoked')),
    expires_at timestamptz,
    revision integer not null check (revision > 0),
    command_id uuid not null,
    content_hash varchar(64) not null,
    granted_by uuid not null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_contract_partner_grant_company unique (org_id, contract_id, company_id),
    constraint uk_contract_partner_grant_command unique (org_id, command_id)
);
create index if not exists ix_contract_partner_grant_company on contract_partner_grant (company_id, status);
create index if not exists ix_contract_partner_grant_contract on contract_partner_grant (contract_id);
