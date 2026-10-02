-- OA 用印与 ERP 付款申请的 Workflow V2 默认审批流。
-- 只在对应 bizType 尚无路由时创建全局默认路由，不覆盖管理员后续配置。
do $$
declare
    v_user_id uuid := '71000000-0000-0000-0000-000000000001'::uuid;
    v_flow jsonb := '{
        "nodes": [
            {"key": "start", "type": "start", "name": "开始", "properties": {}},
            {"key": "approve", "type": "approval", "name": "负责人审批", "properties": {"userIds": ["71000000-0000-0000-0000-000000000001"]}},
            {"key": "end", "type": "end", "name": "结束", "properties": {}}
        ],
        "edges": [
            {"source": "start", "target": "approve"},
            {"source": "approve", "target": "end"}
        ]
    }'::jsonb;
    v_app_id uuid;
    v_ver_id uuid;
begin
    v_app_id := '01a0f690-0000-7000-8000-000000000001'::uuid;
    v_ver_id := '01a0f690-0000-7000-8000-000000000002'::uuid;
    if not exists (select 1 from wf_application where application_code = 'oa.seal.approval') then
        insert into wf_application (
            id, application_code, application_name, business_system_code,
            category, application_type, biz_type, description,
            enabled, current_version_id, created_by, created_at
        ) values (
            v_app_id, 'oa.seal.approval', 'OA 用印审批', 'oa',
            'administration', 'business', 'oa.seal', 'OA 用印申请默认审批流程',
            true, v_ver_id, v_user_id, now()
        );
    else
        select id into v_app_id from wf_application where application_code = 'oa.seal.approval';
    end if;

    if not exists (select 1 from wf_application_version where application_id = v_app_id and version_no = 1) then
        insert into wf_application_version (
            id, application_id, version_no, schema_version,
            contract_version, designer_snapshot, data_schema, form_schema,
            ui_schema, rule_schema, flow_definition, runtime_definition,
            settings, checksum, version_note, published_by, published_at
        ) values (
            v_ver_id, v_app_id, 1, 1,
            '1', '{}'::jsonb, '{}'::jsonb, '{}'::jsonb,
            '{}'::jsonb, '{}'::jsonb, v_flow, v_flow,
            '{}'::jsonb, 'seed_checksum_oa_seal_v1', '初始发布用印审批流', v_user_id, now()
        );
        update wf_application set current_version_id = v_ver_id, updated_at = now() where id = v_app_id;
    end if;

    if not exists (select 1 from wf_application_route where biz_type = 'oa.seal') then
        insert into wf_application_route (
            id, biz_type, organization_id, rule_schema,
            application_id, priority, enabled, created_by, created_at
        ) values (
            '01a0f690-0000-7000-8000-000000000003'::uuid,
            'oa.seal', null, '{}'::jsonb, v_app_id, 10, true, v_user_id, now()
        );
    end if;

    v_app_id := '01a0f690-0000-7000-8000-000000000011'::uuid;
    v_ver_id := '01a0f690-0000-7000-8000-000000000012'::uuid;
    if not exists (select 1 from wf_application where application_code = 'erp.payment.request.approval') then
        insert into wf_application (
            id, application_code, application_name, business_system_code,
            category, application_type, biz_type, description,
            enabled, current_version_id, created_by, created_at
        ) values (
            v_app_id, 'erp.payment.request.approval', 'ERP 付款申请审批', 'erp',
            'finance', 'business', 'erp.payment.request', 'ERP 付款申请默认审批流程',
            true, v_ver_id, v_user_id, now()
        );
    else
        select id into v_app_id from wf_application where application_code = 'erp.payment.request.approval';
    end if;

    if not exists (select 1 from wf_application_version where application_id = v_app_id and version_no = 1) then
        insert into wf_application_version (
            id, application_id, version_no, schema_version,
            contract_version, designer_snapshot, data_schema, form_schema,
            ui_schema, rule_schema, flow_definition, runtime_definition,
            settings, checksum, version_note, published_by, published_at
        ) values (
            v_ver_id, v_app_id, 1, 1,
            '1', '{}'::jsonb, '{}'::jsonb, '{}'::jsonb,
            '{}'::jsonb, '{}'::jsonb, v_flow, v_flow,
            '{}'::jsonb, 'seed_checksum_erp_payment_request_v1', '初始发布付款申请审批流', v_user_id, now()
        );
        update wf_application set current_version_id = v_ver_id, updated_at = now() where id = v_app_id;
    end if;

    if not exists (select 1 from wf_application_route where biz_type = 'erp.payment.request') then
        insert into wf_application_route (
            id, biz_type, organization_id, rule_schema,
            application_id, priority, enabled, created_by, created_at
        ) values (
            '01a0f690-0000-7000-8000-000000000013'::uuid,
            'erp.payment.request', null, '{}'::jsonb, v_app_id, 10, true, v_user_id, now()
        );
    end if;
end $$;
