using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using Hui.Core.Workflow.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow.Admin;

public sealed class WorkflowAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IEnumerable<IWorkflowBusinessHandler> businessHandlers) : ITransientDependency
{
    public async Task<PageResult<WorkflowModelDto>> GetModelsAsync(WorkflowModelQuery input)
    {
        var query = db.Queryable<WorkflowModel>()
            .WhereIF(!string.IsNullOrWhiteSpace(input.Category), x => x.Category == input.Category)
            .WhereIF(input.IsPublished.HasValue, x => x.IsPublished == input.IsPublished)
            .WhereIF(input.IsActive.HasValue, x => x.IsActive == input.IsActive)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x =>
                x.ModelCode.Contains(input.Keyword!) || x.ModelName.Contains(input.Keyword!))
            .OrderBy(x => x.UpdatedAt, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc);

        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<WorkflowModelDto>(rows.Select(ToDto).ToList(), total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<WorkflowModelDto?> GetModelAsync(Guid id)
    {
        var model = await db.Queryable<WorkflowModel>().Where(x => x.Id == id).FirstAsync();
        return model == null ? null : ToDto(model);
    }

    public async Task<Guid> SaveDraftAsync(SaveWorkflowModelDraftInput input, Guid userId)
    {
        var modelCode = input.ModelCode.Trim();
        var modelName = input.ModelName.Trim();
        var category = input.Category.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(modelCode) || string.IsNullOrWhiteSpace(modelName) || string.IsNullOrWhiteSpace(category))
            throw new UserFriendlyException("流程编码、名称和分类不能为空。");
        ValidateGraph(input.GraphData);

        if (await db.Queryable<WorkflowModel>()
                .Where(x => x.ModelCode == modelCode)
                .WhereIF(input.Id.HasValue, x => x.Id != input.Id!.Value)
                .AnyAsync())
            throw new UserFriendlyException("流程模型编码已存在。");

        var now = DateTime.UtcNow;
        var graphJson = input.GraphData.GetRawText();
        var globalConfig = input.GlobalConfig?.GetRawText();
        if (!input.Id.HasValue)
        {
            var id = IdGenerator.New();
            await db.Insertable(new WorkflowModel
            {
                Id = id,
                ModelCode = modelCode,
                ModelName = modelName,
                Category = category,
                RefFormCode = Normalize(input.RefFormCode),
                Version = "v1.0.0",
                IsActive = input.IsActive,
                GraphData = graphJson,
                GlobalConfig = globalConfig,
                CreatedBy = userId,
                CreatedAt = now
            }).ExecuteCommandAsync();
            return id;
        }

        var exists = await db.Queryable<WorkflowModel>().AnyAsync(x => x.Id == input.Id.Value);
        if (!exists) throw new UserFriendlyException("流程模型不存在。");
        await db.Updateable<WorkflowModel>()
            .SetColumns(x => new WorkflowModel
            {
                ModelCode = modelCode,
                ModelName = modelName,
                Category = category,
                RefFormCode = Normalize(input.RefFormCode),
                IsActive = input.IsActive,
                GraphData = graphJson,
                GlobalConfig = globalConfig,
                UpdatedBy = userId,
                UpdatedAt = now
            })
            .Where(x => x.Id == input.Id.Value)
            .ExecuteCommandAsync();
        return input.Id.Value;
    }

    public async Task<string> PublishAsync(Guid id, Guid userId)
    {
        var model = await db.Queryable<WorkflowModel>().Where(x => x.Id == id).FirstAsync();
        if (model == null) throw new UserFriendlyException("流程模型不存在。");
        using var graph = JsonDocument.Parse(model.GraphData);
        ValidateGraph(graph.RootElement);
        await ValidateAssigneesAsync(graph.RootElement);

        var version = NextVersion(model.Version, model.IsPublished);
        var now = DateTime.UtcNow;
        await db.Updateable<WorkflowModel>()
            .SetColumns(x => new WorkflowModel
            {
                Version = version,
                IsPublished = true,
                PublishedGraphData = model.GraphData,
                PublishedGlobalConfig = model.GlobalConfig,
                PublishedAt = now,
                UpdatedBy = userId,
                UpdatedAt = now
            })
            .Where(x => x.Id == id)
            .ExecuteCommandAsync();
        return version;
    }

    public async Task<PageResult<WorkflowInstanceAdminDto>> GetInstancesAsync(WorkflowInstanceAdminQuery input)
    {
        var query = db.Queryable<WorkflowV1Instance, WorkflowModel>((instance, model) => instance.ModelId == model.Id)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Status), (instance, model) => instance.Status == input.Status)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Category), (instance, model) => instance.Category == input.Category)
            .WhereIF(!string.IsNullOrWhiteSpace(input.BizType), (instance, model) => instance.BizType == input.BizType)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (instance, model) =>
                instance.InstanceNo.Contains(input.Keyword!) || instance.Title.Contains(input.Keyword!) || instance.BizId.Contains(input.Keyword!))
            .OrderBy((instance, model) => instance.CreatedAt, OrderByType.Desc)
            .Select((instance, model) => new WorkflowInstanceAdminDto
            {
                Id = instance.Id,
                InstanceNo = instance.InstanceNo,
                ModelCode = model.ModelCode,
                ModelName = model.ModelName,
                ModelVersion = instance.ModelVersion,
                BizType = instance.BizType,
                BizId = instance.BizId,
                Title = instance.Title,
                Category = instance.Category,
                Priority = instance.Priority,
                StarterId = instance.StarterId,
                CurrentNodeName = instance.CurrentNodeName,
                Status = instance.Status,
                CreatedAt = instance.CreatedAt,
                CompletedAt = instance.CompletedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<WorkflowInstanceAdminDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task TerminateAsync(Guid id, string? comment, Guid userId)
    {
        var instance = await db.Queryable<WorkflowV1Instance>().Where(x => x.Id == id).FirstAsync();
        if (instance == null || instance.Status != WorkflowInstanceStatuses.Running)
            throw new UserFriendlyException("流程实例不存在或已结束。");

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            await db.Updateable<WorkflowV1Instance>()
                .SetColumns(x => new WorkflowV1Instance { Status = WorkflowInstanceStatuses.Cancelled, CompletedAt = now })
                .Where(x => x.Id == id && x.Status == WorkflowInstanceStatuses.Running)
                .ExecuteCommandAsync();
            await db.Updateable<WorkflowV1Task>()
                .SetColumns(x => new WorkflowV1Task
                {
                    Status = WorkflowTaskStatuses.Completed,
                    Action = "terminate",
                    Comment = string.IsNullOrWhiteSpace(comment) ? "管理员终止流程" : comment.Trim(),
                    OperatorId = userId,
                    HandledAt = now
                })
                .Where(x => x.InstanceId == id && x.Status == WorkflowTaskStatuses.Pending)
                .ExecuteCommandAsync();
            foreach (var handler in businessHandlers.Where(x => x.CanHandle(instance.BizType)))
            {
                await handler.HandleStatusChangedAsync(new WorkflowBusinessStatusChangedContext
                {
                    InstanceId = instance.Id,
                    OperatorUserId = userId,
                    BizType = instance.BizType,
                    BizId = instance.BizId,
                    Status = WorkflowInstanceStatuses.Cancelled,
                    ChangedAt = now
                });
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private static WorkflowModelDto ToDto(WorkflowModel model) => new()
    {
        Id = model.Id,
        ModelCode = model.ModelCode,
        ModelName = model.ModelName,
        Category = model.Category,
        RefFormCode = model.RefFormCode,
        Version = model.Version,
        IsPublished = model.IsPublished,
        IsActive = model.IsActive,
        GraphData = ParseElement(model.GraphData),
        PublishedGraphData = string.IsNullOrWhiteSpace(model.PublishedGraphData) ? null : ParseElement(model.PublishedGraphData),
        GlobalConfig = string.IsNullOrWhiteSpace(model.GlobalConfig) ? null : ParseElement(model.GlobalConfig),
        CreatedAt = model.CreatedAt,
        UpdatedAt = model.UpdatedAt,
        PublishedAt = model.PublishedAt
    };

    private static JsonElement ParseElement(string json)
    {
        using var document = JsonDocument.Parse(json);
        return document.RootElement.Clone();
    }

    private static void ValidateGraph(JsonElement graph)
    {
        if (graph.ValueKind != JsonValueKind.Object ||
            !graph.TryGetProperty("nodes", out var nodes) || nodes.ValueKind != JsonValueKind.Array || nodes.GetArrayLength() == 0 ||
            !graph.TryGetProperty("edges", out var edges) || edges.ValueKind != JsonValueKind.Array)
            throw new UserFriendlyException("流程图数据无效。");
        var hasStart = nodes.EnumerateArray().Any(x =>
            x.TryGetProperty("properties", out var props) && props.ValueKind == JsonValueKind.Object &&
            props.TryGetProperty("nodeRole", out var role) && role.GetString() == "start");
        var hasEnd = nodes.EnumerateArray().Any(x =>
            x.TryGetProperty("properties", out var props) && props.ValueKind == JsonValueKind.Object &&
            props.TryGetProperty("nodeRole", out var role) && role.GetString() == "end");
        if (!hasStart || !hasEnd) throw new UserFriendlyException("流程图必须包含发起节点和结束节点。");
    }

    private async Task ValidateAssigneesAsync(JsonElement graph)
    {
        var userIds = new HashSet<Guid>();
        var roleIds = new HashSet<Guid>();
        var roleCodes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var node in graph.GetProperty("nodes").EnumerateArray())
        {
            if (!node.TryGetProperty("properties", out var properties) || properties.ValueKind != JsonValueKind.Object ||
                (!properties.TryGetProperty("approveMode", out _) && !properties.TryGetProperty("allowReject", out _)))
                continue;

            var nodeName = GetNodeText(node);
            var assigneeType = GetString(properties, "assigneeType")?.Trim().ToLowerInvariant();
            var assigneeKey = assigneeType switch
            {
                WorkflowAssigneeTypes.User => GetString(properties, "userId") ?? GetString(properties, "assigneeId"),
                WorkflowAssigneeTypes.Role => GetString(properties, "roleId") ?? GetString(properties, "assigneeId"),
                _ => null
            };

            if (string.IsNullOrWhiteSpace(assigneeType) || string.IsNullOrWhiteSpace(assigneeKey))
                throw new UserFriendlyException($"审批节点“{nodeName}”未配置审批人。");

            if (assigneeType == WorkflowAssigneeTypes.User)
            {
                if (!Guid.TryParse(assigneeKey, out var userId))
                    throw new UserFriendlyException($"审批节点“{nodeName}”的用户 ID 无效。");
                userIds.Add(userId);
            }
            else if (assigneeType == WorkflowAssigneeTypes.Role)
            {
                if (Guid.TryParse(assigneeKey, out var roleId)) roleIds.Add(roleId);
                else roleCodes.Add(assigneeKey.Trim());
            }
            else
            {
                throw new UserFriendlyException($"审批节点“{nodeName}”暂不支持审批人类型 {assigneeType}。");
            }
        }

        if (userIds.Count > 0)
        {
            var validUsers = await db.Queryable<SUser>()
                .Where(x => userIds.Contains(x.Id) && x.State == 1)
                .Select(x => x.Id)
                .ToListAsync();
            if (validUsers.Count != userIds.Count) throw new UserFriendlyException("流程中存在无效或已停用的审批用户。");
        }

        if (roleIds.Count > 0 || roleCodes.Count > 0)
        {
            var roles = await db.Queryable<SRole>()
                .Where(x => x.Enabled && (roleIds.Contains(x.Id) || roleCodes.Contains(x.Code)))
                .Select(x => new { x.Id, x.Code })
                .ToListAsync();
            if (roles.Select(x => x.Id).Distinct().Count() < roleIds.Count ||
                roles.Select(x => x.Code).Distinct(StringComparer.OrdinalIgnoreCase).Count(code => roleCodes.Contains(code)) < roleCodes.Count)
                throw new UserFriendlyException("流程中存在无效或已停用的审批角色。");
        }
    }

    private static string GetNodeText(JsonElement node)
    {
        if (!node.TryGetProperty("text", out var text)) return GetString(node, "id") ?? string.Empty;
        if (text.ValueKind == JsonValueKind.String) return text.GetString() ?? string.Empty;
        if (text.ValueKind == JsonValueKind.Object && text.TryGetProperty("value", out var value)) return value.GetString() ?? string.Empty;
        return GetString(node, "id") ?? string.Empty;
    }

    private static string? GetString(JsonElement element, string propertyName) =>
        element.ValueKind == JsonValueKind.Object && element.TryGetProperty(propertyName, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;

    private static string NextVersion(string current, bool published)
    {
        if (!published) return string.IsNullOrWhiteSpace(current) ? "v1.0.0" : current;
        var text = current.TrimStart('v', 'V');
        var parts = text.Split('.');
        if (parts.Length == 3 && int.TryParse(parts[0], out var major) && int.TryParse(parts[1], out var minor))
            return $"v{major}.{minor + 1}.0";
        return "v1.1.0";
    }

    private static string? Normalize(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
