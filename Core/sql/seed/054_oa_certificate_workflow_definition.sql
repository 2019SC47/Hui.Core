-- OA 证照借用 Workflow V2 默认审批流；已有 oa.certificate-loan 路由时不覆盖。
do $$
declare
    v_app_id uuid := md5('aster.workflow.oa.certificate-loan.app')::uuid;
    v_ver_id uuid := md5('aster.workflow.oa.certificate-loan.v1')::uuid;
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
begin
    if not exists (select 1 from wf_application where application_code = 'oa.certificate-loan.approval') then
        insert into wf_application (
            id, application_code, application_name, business_system_code,
            category, application_type, biz_type, description,
            enabled, current_version_id, created_by, created_at
        ) values (
            v_app_id, 'oa.certificate-loan.approval', 'OA 证照借用审批', 'oa',
            'administration', 'business', 'oa.certificate-loan', 'OA 证照借用默认审批流程',
            true, v_ver_id, v_user_id, now()
        );
    else
        select id into v_app_id from wf_application where application_code = 'oa.certificate-loan.approval';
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
            '{}'::jsonb, 'seed_checksum_oa_certificate_loan_v1', '初始发布证照借用审批流', v_user_id, now()
        );
        update wf_application set current_version_id = v_ver_id, updated_at = now() where id = v_app_id;
    end if;

    if not exists (select 1 from wf_application_route where biz_type = 'oa.certificate-loan') then
        insert into wf_application_route (
            id, biz_type, organization_id, rule_schema,
            application_id, priority, enabled, created_by, created_at
        ) values (
            md5('aster.workflow.oa.certificate-loan.route')::uuid,
            'oa.certificate-loan', null, '{}'::jsonb, v_app_id, 10, true, v_user_id, now()
        );
    end if;
end $$;
