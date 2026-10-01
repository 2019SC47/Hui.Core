using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow.Admin;

[ExposeServices(typeof(IWorkflowDataSourceProvider))]
public sealed class SystemWorkflowDataSourceProvider(ISqlSugarClient db) : IWorkflowDataSourceProvider, ITransientDependency
{
    private static readonly IReadOnlyList<WorkflowDataSourceDefinition> Definitions =
    [
        new()
        {
            Code = "system.organization",
            Name = "当前用户组织",
            Shape = WorkflowDataSourceShapes.List,
            ValueType = WorkflowDataTypes.Guid,
            SupportsSearch = true,
            SupportsPaging = false
        },
        new()
        {
            Code = "system.department",
            Name = "当前组织部门",
            Shape = WorkflowDataSourceShapes.Tree,
            ValueType = WorkflowDataTypes.Guid,
            SupportsSearch = true,
            SupportsPaging = false
        },
        new()
        {
            Code = "system.user",
            Name = "当前组织人员",
            Shape = WorkflowDataSourceShapes.List,
            ValueType = WorkflowDataTypes.Guid,
            SupportsSearch = true,
            SupportsPaging = true
        }
    ];

    public IReadOnlyList<WorkflowDataSourceDefinition> GetDefinitions() => Definitions;

    public bool CanHandle(string code) => Definitions.Any(x => x.Code.Equals(code, StringComparison.OrdinalIgnoreCase));

    public Task<IReadOnlyList<WorkflowDataSourceItem>> QueryAsync(
        string code,
        WorkflowDataSourceQuery query,
        WorkflowDataSourceContext context,
        CancellationToken cancellationToken = default) => code switch
        {
            "system.organization" => QueryOrganizationsAsync(query, context),
            "system.department" => QueryDepartmentsAsync(query, context),
            "system.user" => QueryUsersAsync(query, context),
            _ => Task.FromResult<IReadOnlyList<WorkflowDataSourceItem>>([])
        };

    private async Task<IReadOnlyList<WorkflowDataSourceItem>> QueryOrganizationsAsync(
        WorkflowDataSourceQuery query,
        WorkflowDataSourceContext context)
    {
        var keyword = query.Keyword?.Trim();
        var orgIds = await db.Queryable<SEmployee>()
            .Where(x => x.UserId == context.UserId && x.State == 1)
            .Select(x => x.OrgId)
            .Distinct()
            .ToListAsync();
        if (orgIds.Count == 0) return [];

        var rows = await db.Queryable<SOrg>()
            .Where(x => orgIds.Contains(x.Id) && x.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Name.Contains(keyword!) || x.Code.Contains(keyword!))
            .OrderBy(x => x.Sort)
            .OrderBy(x => x.Name)
            .ToListAsync();
        return rows.Select(x => new WorkflowDataSourceItem
        {
            Value = x.Id.ToString(),
            Label = x.Name,
            ParentValue = x.ParentId?.ToString(),
            Extra = new Dictionary<string, object?> { ["code"] = x.Code }
        }).ToList();
    }

    private async Task<IReadOnlyList<WorkflowDataSourceItem>> QueryDepartmentsAsync(
        WorkflowDataSourceQuery query,
        WorkflowDataSourceContext context)
    {
        if (!context.OrganizationId.HasValue) return [];
        var keyword = query.Keyword?.Trim();
        var rows = await db.Queryable<SDepartment>()
            .Where(x => x.OrgId == context.OrganizationId.Value && x.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Name.Contains(keyword!) || x.Code.Contains(keyword!))
            .OrderBy(x => x.Sort)
            .OrderBy(x => x.Name)
            .ToListAsync();
        return rows.Select(x => new WorkflowDataSourceItem
        {
            Value = x.Id.ToString(),
            Label = x.Name,
            ParentValue = x.ParentId?.ToString(),
            Extra = new Dictionary<string, object?> { ["code"] = x.Code }
        }).ToList();
    }

    private async Task<IReadOnlyList<WorkflowDataSourceItem>> QueryUsersAsync(
        WorkflowDataSourceQuery query,
        WorkflowDataSourceContext context)
    {
        if (!context.OrganizationId.HasValue) return [];
        var keyword = query.Keyword?.Trim();
        var rows = await db.Queryable<SEmployee>()
            .Where(x => x.OrgId == context.OrganizationId.Value && x.State == 1)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x =>
                x.Name.Contains(keyword!) || x.EmployeeNo.Contains(keyword!))
            .OrderBy(x => x.Name)
            .ToPageListAsync(query.PageIndex, query.PageSize);
        return rows.Select(x => new WorkflowDataSourceItem
        {
            Value = x.UserId.ToString(),
            Label = x.Name,
            Extra = new Dictionary<string, object?>
            {
                ["employeeId"] = x.Id,
                ["employeeNo"] = x.EmployeeNo,
                ["deptId"] = x.DeptId,
                ["jobTitle"] = x.JobTitle
            }
        }).ToList();
    }
}

