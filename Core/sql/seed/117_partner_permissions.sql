-- PartnerPortal 外部企业协作门户管理端动作权限与角色绑定
INSERT INTO sys_function_action (id, menu_id, code, name, description, enabled, created_at)
VALUES (
    '81000000-0000-0000-0000-000000000001'::uuid,
    NULL,
    'partner.manage',
    '外部企业协作管理',
    '开通、维护外部供应商/客户企业协作与成员邀请',
    TRUE,
    NOW()
)
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description,
    enabled = TRUE;

-- 授权给系统管理员与平台运维
INSERT INTO sys_role_permission (role_id, permission_code, created_at)
SELECT r.id, 'partner.manage', NOW()
FROM sys_role r
WHERE r.code IN ('SYSTEM_ADMIN', 'PLATFORM_OPS')
ON CONFLICT (role_id, permission_code) DO NOTHING;
