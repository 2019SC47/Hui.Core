using Hui.Core.OA.Entities;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

[ExposeServices(typeof(IWorkItemProvider))]
public sealed class OaTaskWorkItemProvider(ISqlSugarClient db) : IWorkItemProvider, ITransientDependency
{
    public async Task<WorkItemProviderResult> GetPendingAsync(Guid userId, Guid? orgId, WorkItemProviderQuery input)
    {
        if (!orgId.HasValue || !Matches(input.Source, WorkItemSources.OaTask) || !Matches(input.Kind, WorkItemKinds.Task) ||
            !Matches(input.BusinessSystemCode, "oa"))
            return new WorkItemProviderResult();

        var keyword = input.Keyword?.Trim();
        var query = db.Queryable<OaTask, OaProject>((task, project) => task.ProjectId == project.Id)
            .Where((task, project) =>
                task.OrgId == orgId.Value &&
                task.AssigneeUserId == userId &&
                task.Status == "TODO" &&
                project.Status == "ACTIVE")
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (task, project) =>
                task.Title.Contains(keyword!) || project.Name.Contains(keyword!));

        RefAsync<int> total = 0;
        var rows = await query
            .OrderBy((task, project) => task.DueAt, OrderByType.Asc)
            .OrderBy((task, project) => task.CreatedAt, OrderByType.Desc)
            .Select((task, project) => new
            {
                task.Id,
                task.ProjectId,
                task.Title,
                task.Description,
                task.DueAt,
                task.Revision,
                task.CreatedAt,
                ProjectName = project.Name
            })
            .ToPageListAsync(1, input.Take, total);

        var now = DateTime.UtcNow;
        return new WorkItemProviderResult
        {
            TotalCount = total.Value,
            Items = rows.Select(x => new WorkItemDto
            {
                Id = x.Id,
                Source = WorkItemSources.OaTask,
                Kind = WorkItemKinds.Task,
                BusinessSystemCode = "oa",
                BizType = "oa.project.task",
                BizId = x.Id.ToString(),
                ContextId = x.ProjectId.ToString(),
                ContextName = x.ProjectName,
                Title = x.Title,
                Summary = x.Description,
                ActionLabel = "待完成",
                Priority = PriorityOf(x.DueAt, now),
                Revision = x.Revision,
                DueAt = x.DueAt,
                CreatedAt = x.CreatedAt,
                IsOverdue = x.DueAt.HasValue && x.DueAt.Value < now
            }).ToList()
        };
    }

    private static string PriorityOf(DateTime? dueAt, DateTime now)
    {
        if (!dueAt.HasValue) return "normal";
        if (dueAt.Value < now) return "urgent";
        return dueAt.Value <= now.AddDays(3) ? "high" : "normal";
    }

    private static bool Matches(string? filter, string value) =>
        string.IsNullOrWhiteSpace(filter) || string.Equals(filter.Trim(), value, StringComparison.OrdinalIgnoreCase);
}
