namespace Hui.Core.Workflow;

public sealed class WorkflowFormControlDefinition
{
    public string Type { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public bool SupportsDataSource { get; set; }
    public bool SupportsColumns { get; set; }
}

public static class WorkflowFormControlTypes
{
    public static readonly IReadOnlyList<WorkflowFormControlDefinition> All =
    [
        new() { Type = "text", Name = "单行文本" },
        new() { Type = "textarea", Name = "多行文本" },
        new() { Type = "number", Name = "数字" },
        new() { Type = "currency", Name = "金额" },
        new() { Type = "percentage", Name = "百分比" },
        new() { Type = "date", Name = "日期" },
        new() { Type = "datetime", Name = "日期时间" },
        new() { Type = "dateRange", Name = "日期范围" },
        new() { Type = "time", Name = "时间" },
        new() { Type = "select", Name = "下拉", SupportsDataSource = true },
        new() { Type = "radio", Name = "单选", SupportsDataSource = true },
        new() { Type = "checkbox", Name = "多选", SupportsDataSource = true },
        new() { Type = "switch", Name = "开关" },
        new() { Type = "userPicker", Name = "人员", SupportsDataSource = true },
        new() { Type = "departmentPicker", Name = "部门", SupportsDataSource = true },
        new() { Type = "organizationPicker", Name = "组织", SupportsDataSource = true },
        new() { Type = "attachment", Name = "附件" },
        new() { Type = "image", Name = "图片" },
        new() { Type = "richText", Name = "富文本" },
        new() { Type = "entityPicker", Name = "业务对象", SupportsDataSource = true },
        new() { Type = "detailGrid", Name = "明细表格", SupportsColumns = true },
        new() { Type = "description", Name = "说明文字" }
    ];
}

public static class WorkflowUiLayoutTypes
{
    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "field",
        "section",
        "group",
        "tabs",
        "tab",
        "divider"
    };
}

