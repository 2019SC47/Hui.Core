-- ERP 采购订单 Workflow V2 流程定义与默认路由种子
-- 提供 erp.purchase.order 的开箱即用审批流（开始 -> 采购主管审批 -> 结束）

do $$
declare
    v_app_id uuid := '01a0f670-0000-7000-8000-000000000001'::uuid;
    v_ver_id uuid := '01a0f670-0000-7000-8000-000000000002'::uuid;
    v_route_id uuid := '01a0f670-0000-7000-8000-000000000003'::uuid;
    v_user_id uuid := '71000000-0000-0000-0000-000000000001'::uuid;
    v_flow jsonb := '{
        "nodes": [
            {"key": "start", "type": "start", "name": "开始", "properties": {}},
            {"key": "approve", "type": "approval", "name": "采购主管审批", "properties": {"userIds": ["71000000-0000-0000-0000-000000000001"]}},
            {"key": "end", "type": "end", "name": "结束", "properties": {}}
        ],
        "edges": [
            {"source": "start", "target": "approve"},
            {"source": "approve", "target": "end"}
        ]
    }'::jsonb;
begin
    -- 1. 创建应用
    if not exists (select 1 from wf_application where application_code = 'erp.purchase.order.approval') then
        insert into wf_application (
            id, application_code, application_name, business_system_code,
            category, application_type, biz_type, description,
            enabled, current_version_id, created_by, created_at
        ) values (
            v_app_id, 'erp.purchase.order.approval', 'ERP 采购订单审批', 'erp',
            'procurement', 'business', 'erp.purchase.order', 'ERP 采购订单标准审批流程',
            true, v_ver_id, v_user_id, now()
        );
    else
        select id into v_app_id from wf_application where application_code = 'erp.purchase.order.approval';
    end if;

    -- 2. 创建版本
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
            '{}'::jsonb, 'seed_checksum_po_v1', '初始发布采购订单审批流', v_user_id, now()
        );

        update wf_application set current_version_id = v_ver_id, updated_at = now() where id = v_app_id;
    end if;

    -- 3. 创建全局默认路由
    if not exists (select 1 from wf_application_route where biz_type = 'erp.purchase.order') then
        insert into wf_application_route (
            id, biz_type, organization_id, rule_schema,
            application_id, priority, enabled, created_by, created_at
        ) values (
            v_route_id, 'erp.purchase.order', null, '{}'::jsonb,
            v_app_id, 10, true, v_user_id, now()
        );
    end if;
end $$;
