-- PartnerPortal 外部企业协作门户基础表结构
-- 包含外部企业主体、成员、固定角色、ERP主数据绑定以及成员安全邀请

CREATE TABLE IF NOT EXISTS partner_company (
    id UUID PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    unified_credit_code VARCHAR(64),
    country_code VARCHAR(3),
    contact_name VARCHAR(100),
    phone VARCHAR(50),
    email VARCHAR(200),
    address VARCHAR(500),
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_partner_company_credit_code 
    ON partner_company(unified_credit_code) 
    WHERE unified_credit_code IS NOT NULL AND unified_credit_code <> '';

CREATE INDEX IF NOT EXISTS idx_partner_company_status 
    ON partner_company(status);

CREATE TABLE IF NOT EXISTS partner_company_member (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    user_id UUID NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    title VARCHAR(100),
    mobile VARCHAR(50),
    email VARCHAR(200),
    is_owner BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    CONSTRAINT uq_partner_company_member UNIQUE (company_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_partner_member_user 
    ON partner_company_member(user_id);

CREATE INDEX IF NOT EXISTS idx_partner_member_company 
    ON partner_company_member(company_id);

CREATE TABLE IF NOT EXISTS partner_member_role (
    id UUID PRIMARY KEY,
    member_id UUID NOT NULL,
    role_code VARCHAR(40) NOT NULL,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_partner_member_role UNIQUE (member_id, role_code)
);

CREATE INDEX IF NOT EXISTS idx_partner_member_role_member 
    ON partner_member_role(member_id);

CREATE TABLE IF NOT EXISTS partner_company_binding (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    org_id UUID NOT NULL,
    binding_type VARCHAR(20) NOT NULL,
    business_id UUID NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    CONSTRAINT uq_partner_company_binding UNIQUE (org_id, binding_type, business_id)
);

CREATE INDEX IF NOT EXISTS idx_partner_binding_company 
    ON partner_company_binding(company_id);

CREATE TABLE IF NOT EXISTS partner_invitation (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    invitee_email VARCHAR(200),
    invitee_mobile VARCHAR(50),
    token_hash VARCHAR(64) NOT NULL,
    role_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    expires_at TIMESTAMPTZ NOT NULL,
    invited_by UUID NOT NULL,
    accepted_by UUID,
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_partner_invitation_token UNIQUE (token_hash)
);

CREATE INDEX IF NOT EXISTS idx_partner_invitation_company 
    ON partner_invitation(company_id);
