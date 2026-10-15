-- Workflow Application 必须保留一份可继续编辑的 Draft。
-- 历史 Seed 直接创建了 Application + Version + Route，遗漏 Draft；
-- 已发布应用从当前版本恢复草稿，未发布应用补空草稿。
insert into wf_application_draft (
    application_id,
    revision,
    designer_data,
    data_schema,
    form_schema,
    ui_schema,
    rule_schema,
    flow_schema,
    settings,
    updated_by,
    updated_at
)
select
    a.id,
    0,
    coalesce(v.designer_snapshot, '{}'::jsonb),
    coalesce(v.data_schema, '{}'::jsonb),
    coalesce(v.form_schema, '{}'::jsonb),
    coalesce(v.ui_schema, '{}'::jsonb),
    coalesce(v.rule_schema, '{}'::jsonb),
    coalesce(v.flow_definition, '{}'::jsonb),
    coalesce(v.settings, '{}'::jsonb),
    coalesce(v.published_by, a.updated_by, a.created_by),
    coalesce(v.published_at, a.updated_at, a.created_at, now())
from wf_application a
left join wf_application_version v on v.id = a.current_version_id
on conflict (application_id) do nothing;

