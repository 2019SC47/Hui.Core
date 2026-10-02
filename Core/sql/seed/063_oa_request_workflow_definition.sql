-- OA 请假、出差、报销 Workflow V2 默认审批流；已有对应路由时不覆盖。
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
    v_app_id := md5('aster.workflow.oa.leave.application')::uuid;
    v_ver_id := md5('aster.workflow.oa.leave.version.1')::uuid;
    if not exists (select 1 from wf_application where application_code = 'oa.leave.approval') then
        insert into wf_application (
            id, application_code, application_name, business_system_code,
            category, application_type, biz_type, description,
            enabled, current_version_id, created_by, created_at
        ) values (
            v_app_id, 'oa.leave.approval', 'OA 请假审批', 'oa',
            'attendance', 'business', 'oa.leave', 'OA 请假默认审批流程',
            true, v_ver_id, v_user_id, now()
        );
    else
        select id into v_app_id from wf_application where application_code = 'oa.leave.approval';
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
            '{}'::jsonb, 'seed_checksum_oa_leave_v1', '初始发布请假审批流', v_user_id, now()
        );
        update wf_application set current_version_id = v_ver_id, updated_at = now() where id = v_app_id;
    end if;

    if not exists (select 1 from wf_application_route where biz_type = 'oa.leave') then
        insert into wf_application_route (
            id, biz_type, organization_id, rule_schema,
            application_id, priority, enabled, created_by, created_at
        ) values (
            md5('aster.workflow.oa.leave.route')::uuid,
            'oa.leave', null, '{}'::jsonb, v_app_id, 10, true, v_user_id, now()
        );
    end if;

    v_app_id := md5('aster.workflow.oa.trip.application')::uuid;
    v_ver_id := md5('aster.workflow.oa.trip.version.1')::uuid;
    if not exists (select 1 from wf_application where application_code = 'oa.trip.approval') then
        insert into wf_application (
            id, application_code, application_name, business_system_code,
            category, application_type, biz_type, description,
            enabled, current_version_id, created_by, created_at
        ) values (
            v_app_id, 'oa.trip.approval', 'OA 出差审批', 'oa',
            'attendance', 'business', 'oa.trip', 'OA 出差默认审批流程',
            true, v_ver_id, v_user_id, now()
        );
    else
        select id into v_app_id from wf_application where application_code = 'oa.trip.approval';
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
            '{}'::jsonb, 'seed_checksum_oa_trip_v1', '初始发布出差审批流', v_user_id, now()
        );
        update wf_application set current_version_id = v_ver_id, updated_at = now() where id = v_app_id;
    end if;

    if not exists (select 1 from wf_application_route where biz_type = 'oa.trip') then
        insert into wf_application_route (
            id, biz_type, organization_id, rule_schema,
            application_id, priority, enabled, created_by, created_at
        ) values (
            md5('aster.workflow.oa.trip.route')::uuid,
            'oa.trip', null, '{}'::jsonb, v_app_id, 10, true, v_user_id, now()
        );
    end if;

    v_app_id := md5('aster.workflow.oa.expense.application')::uuid;
    v_ver_id := md5('aster.workflow.oa.expense.version.1')::uuid;
    if not exists (select 1 from wf_application where application_code = 'oa.expense.approval') then
        insert into wf_application (
            id, application_code, application_name, business_system_code,
            category, application_type, biz_type, description,
            enabled, current_version_id, created_by, created_at
        ) values (
            v_app_id, 'oa.expense.approval', 'OA 报销审批', 'oa',
            'finance', 'business', 'oa.expense', 'OA 报销默认审批流程',
            true, v_ver_id, v_user_id, now()
        );
    else
        select id into v_app_id from wf_application where application_code = 'oa.expense.approval';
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
            '{}'::jsonb, 'seed_checksum_oa_expense_v1', '初始发布报销审批流', v_user_id, now()
        );
        update wf_application set current_version_id = v_ver_id, updated_at = now() where id = v_app_id;
    end if;

    if not exists (select 1 from wf_application_route where biz_type = 'oa.expense') then
        insert into wf_application_route (
            id, biz_type, organization_id, rule_schema,
            application_id, priority, enabled, created_by, created_at
        ) values (
            md5('aster.workflow.oa.expense.route')::uuid,
            'oa.expense', null, '{}'::jsonb, v_app_id, 10, true, v_user_id, now()
        );
    end if;
end $$;
