-- Legacy Workflow V1 / OA integration.
-- This script depends on 024_workflow.sql (wf_model / wf_instance / wf_task).
-- 024 is intentionally excluded from the default DbInit chain while Workflow V2 is being built,
-- therefore 059 must not be registered in the default upgrade chain either.

create unique index if not exists ux_wf_instance_running_biz
    on wf_instance (biz_type, biz_id)
    where status = 'running';

insert into wf_model (
    id, model_code, model_name, category, ref_form_code, version,
    is_published, is_active, graph_data, published_graph_data,
    created_at, published_at
)
select md5('aster.workflow.oa.leave')::uuid,
       'OA_LEAVE', 'OA 请假审批', 'oa', 'oa.leave', 'v1.0.0',
       true, true,
       $json${"nodes":[{"id":"start","text":"发起","properties":{"nodeRole":"start"}},{"id":"approve","text":"负责人审批","properties":{"approveMode":"single","allowReject":true,"assigneeType":"role","roleId":"SYSTEM_ADMIN"}},{"id":"end","text":"结束","properties":{"nodeRole":"end"}}],"edges":[{"id":"e1","sourceNodeId":"start","targetNodeId":"approve","properties":{}},{"id":"e2","sourceNodeId":"approve","targetNodeId":"end","properties":{}}]}$json$,
       $json${"nodes":[{"id":"start","text":"发起","properties":{"nodeRole":"start"}},{"id":"approve","text":"负责人审批","properties":{"approveMode":"single","allowReject":true,"assigneeType":"role","roleId":"SYSTEM_ADMIN"}},{"id":"end","text":"结束","properties":{"nodeRole":"end"}}],"edges":[{"id":"e1","sourceNodeId":"start","targetNodeId":"approve","properties":{}},{"id":"e2","sourceNodeId":"approve","targetNodeId":"end","properties":{}}]}$json$,
       now(), now()
where not exists (select 1 from wf_model where model_code = 'OA_LEAVE');

insert into wf_model (
    id, model_code, model_name, category, ref_form_code, version,
    is_published, is_active, graph_data, published_graph_data,
    created_at, published_at
)
select md5('aster.workflow.oa.trip')::uuid,
       'OA_TRIP', 'OA 出差审批', 'oa', 'oa.trip', 'v1.0.0',
       true, true,
       $json${"nodes":[{"id":"start","text":"发起","properties":{"nodeRole":"start"}},{"id":"approve","text":"负责人审批","properties":{"approveMode":"single","allowReject":true,"assigneeType":"role","roleId":"SYSTEM_ADMIN"}},{"id":"end","text":"结束","properties":{"nodeRole":"end"}}],"edges":[{"id":"e1","sourceNodeId":"start","targetNodeId":"approve","properties":{}},{"id":"e2","sourceNodeId":"approve","targetNodeId":"end","properties":{}}]}$json$,
       $json${"nodes":[{"id":"start","text":"发起","properties":{"nodeRole":"start"}},{"id":"approve","text":"负责人审批","properties":{"approveMode":"single","allowReject":true,"assigneeType":"role","roleId":"SYSTEM_ADMIN"}},{"id":"end","text":"结束","properties":{"nodeRole":"end"}}],"edges":[{"id":"e1","sourceNodeId":"start","targetNodeId":"approve","properties":{}},{"id":"e2","sourceNodeId":"approve","targetNodeId":"end","properties":{}}]}$json$,
       now(), now()
where not exists (select 1 from wf_model where model_code = 'OA_TRIP');

insert into wf_model (
    id, model_code, model_name, category, ref_form_code, version,
    is_published, is_active, graph_data, published_graph_data,
    created_at, published_at
)
select md5('aster.workflow.oa.expense')::uuid,
       'OA_EXPENSE', 'OA 报销审批', 'oa', 'oa.expense', 'v1.0.0',
       true, true,
       $json${"nodes":[{"id":"start","text":"发起","properties":{"nodeRole":"start"}},{"id":"approve","text":"负责人审批","properties":{"approveMode":"single","allowReject":true,"assigneeType":"role","roleId":"SYSTEM_ADMIN"}},{"id":"end","text":"结束","properties":{"nodeRole":"end"}}],"edges":[{"id":"e1","sourceNodeId":"start","targetNodeId":"approve","properties":{}},{"id":"e2","sourceNodeId":"approve","targetNodeId":"end","properties":{}}]}$json$,
       $json${"nodes":[{"id":"start","text":"发起","properties":{"nodeRole":"start"}},{"id":"approve","text":"负责人审批","properties":{"approveMode":"single","allowReject":true,"assigneeType":"role","roleId":"SYSTEM_ADMIN"}},{"id":"end","text":"结束","properties":{"nodeRole":"end"}}],"edges":[{"id":"e1","sourceNodeId":"start","targetNodeId":"approve","properties":{}},{"id":"e2","sourceNodeId":"approve","targetNodeId":"end","properties":{}}]}$json$,
       now(), now()
where not exists (select 1 from wf_model where model_code = 'OA_EXPENSE');

