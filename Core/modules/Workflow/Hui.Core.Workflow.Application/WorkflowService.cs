using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using Hui.Core.Workflow.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow;

public sealed class WorkflowService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    WorkflowGraphEngine graphEngine,
    IEnumerable<IWorkflowBusinessHandler> businessHandlers) : IWorkflowService, ITransientDependency
{
    public async Task<Guid> StartAsync(StartWorkflowInput input, Guid userId)
    {
        var modelCode = input.ModelCode.Trim();
        var model = await db.Queryable<WorkflowModel>()
            .Where(x => x.ModelCode == modelCode && x.IsPublished && x.IsActive)
            .FirstAsync();
        if (model == null || string.IsNullOrWhiteSpace(model.PublishedGraphData))
            throw new UserFriendlyException("流程模型不存在、未发布或已停用。");

        var bizType = input.BizType.Trim();
        var bizId = input.BizId.Trim();
        var title = input.Title.Trim();
        if (string.IsNullOrWhiteSpace(bizType) || string.IsNullOrWhiteSpace(bizId) || string.IsNullOrWhiteSpace(title))
            throw new UserFriendlyException("业务类型、业务主键和标题不能为空。");
        if (await db.Queryable<WorkflowInstance>().AnyAsync(x =>
                x.BizType == bizType && x.BizId == bizId && x.Status == WorkflowInstanceStatuses.Running))
            throw new UserFriendlyException("当前业务已经存在审批中的流程。");

        var priority = NormalizePriority(input.Priority);
        var step = graphEngine.FindFirstStep(model.PublishedGraphData, input.Variables);
        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        var instance = new WorkflowInstance
        {
            Id = id,
            InstanceNo = $"WF{now:yyyyMMddHHmmss}{id:N}"[..22].ToUpperInvariant(),
            ModelId = model.Id,
            ModelVersion = model.Version,
            GraphSnapshot = model.PublishedGraphData,
            Variables = JsonSerializer.Serialize(input.Variables),
            BizType = bizType,
            BizId = bizId,
            Title = title,
            Category = model.Category,
            Priority = priority,
            StarterId = userId,
            CurrentNodeId = step.NodeId,
            CurrentNodeName = step.NodeName,
            Status = step.Ended ? WorkflowInstanceStatuses.Approved : WorkflowInstanceStatuses.Running,
            CreatedAt = now,
            CompletedAt = step.Ended ? now : null
        };

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(instance).ExecuteCommandAsync();
            if (!step.Ended)
                await db.Insertable(CreateTask(instance.Id, step, now)).ExecuteCommandAsync();
            await NotifyBusinessStatusAsync(instance.Id, instance.BizType, instance.BizId, instance.Status, now, userId);
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<WorkflowTaskDto>> GetPendingAsync(WorkflowTaskQuery input, Guid userId)
    {
        var roleKeys = await GetUserRoleKeysAsync(userId);
        if (roleKeys.Count == 0) roleKeys.Add(string.Empty);
        var userKey = userId.ToString();
        var query = db.Queryable<WorkflowTask, WorkflowInstance>((task, instance) => task.InstanceId == instance.Id)
            .Where((task, instance) => task.Status == WorkflowTaskStatuses.Pending && instance.Status == WorkflowInstanceStatuses.Running)
            .Where((task, instance) =>
                (task.AssigneeType == WorkflowAssigneeTypes.User && task.AssigneeId == userKey) ||
                (task.AssigneeType == WorkflowAssigneeTypes.Role && roleKeys.Contains(task.AssigneeId)))
            .WhereIF(!string.IsNullOrWhiteSpace(input.Category), (task, instance) => instance.BizType == input.Category)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Priority), (task, instance) => instance.Priority == input.Priority)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (task, instance) =>
                instance.Title.Contains(input.Keyword!) || instance.InstanceNo.Contains(input.Keyword!))
            .OrderBy((task, instance) => instance.CreatedAt, OrderByType.Desc)
            .Select((task, instance) => new WorkflowTaskDto
            {
                Id = task.Id,
                InstanceId = instance.Id,
                TaskNo = instance.InstanceNo,
                Title = instance.Title,
                Category = instance.BizType,
                Priority = instance.Priority,
                StarterId = instance.StarterId,
                CurrentStep = task.TaskName,
                Status = task.Status,
                Action = task.Action,
                Comment = task.Comment,
                FieldPermissions = task.FieldPermissions,
                CreatedAt = task.CreatedAt,
                HandledAt = task.HandledAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillStarterInfoAsync(items);
        return new PageResult<WorkflowTaskDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<WorkflowInstanceDto>> GetInitiatedAsync(WorkflowTaskQuery input, Guid userId)
    {
        var query = db.Queryable<WorkflowInstance>()
            .Where(x => x.StarterId == userId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Category), x => x.BizType == input.Category)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Priority), x => x.Priority == input.Priority)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Title.Contains(input.Keyword!) || x.InstanceNo.Contains(input.Keyword!))
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new WorkflowInstanceDto
            {
                Id = x.Id,
                InstanceNo = x.InstanceNo,
                ModelVersion = x.ModelVersion,
                BizType = x.BizType,
                BizId = x.BizId,
                Title = x.Title,
                Category = x.Category,
                Priority = x.Priority,
                StarterId = x.StarterId,
                CurrentNodeId = x.CurrentNodeId,
                CurrentNodeName = x.CurrentNodeName,
                Status = x.Status,
                CreatedAt = x.CreatedAt,
                CompletedAt = x.CompletedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillStarterInfoAsync(items);
        return new PageResult<WorkflowInstanceDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<WorkflowTaskDto>> GetCompletedAsync(WorkflowTaskQuery input, Guid userId)
    {
        var query = db.Queryable<WorkflowTask, WorkflowInstance>((task, instance) => task.InstanceId == instance.Id)
            .Where((task, instance) => task.Status == WorkflowTaskStatuses.Completed && task.OperatorId == userId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Category), (task, instance) => instance.BizType == input.Category)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Priority), (task, instance) => instance.Priority == input.Priority)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (task, instance) =>
                instance.Title.Contains(input.Keyword!) || instance.InstanceNo.Contains(input.Keyword!))
            .OrderBy((task, instance) => task.HandledAt, OrderByType.Desc)
            .Select((task, instance) => new WorkflowTaskDto
            {
                Id = task.Id,
                InstanceId = instance.Id,
                TaskNo = instance.InstanceNo,
                Title = instance.Title,
                Category = instance.BizType,
                Priority = instance.Priority,
                StarterId = instance.StarterId,
                CurrentStep = task.TaskName,
                Status = task.Status,
                Action = task.Action,
                Comment = task.Comment,
                FieldPermissions = task.FieldPermissions,
                CreatedAt = task.CreatedAt,
                HandledAt = task.HandledAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillStarterInfoAsync(items);
        return new PageResult<WorkflowTaskDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public Task ApproveAsync(Guid taskId, HandleWorkflowTaskInput input, Guid userId) =>
        HandleAsync(taskId, WorkflowActions.Approve, input.Comment, userId);

    public Task RejectAsync(Guid taskId, HandleWorkflowTaskInput input, Guid userId) =>
        HandleAsync(taskId, WorkflowActions.Reject, input.Comment, userId);

    private async Task HandleAsync(Guid taskId, string action, string? comment, Guid userId)
    {
        var task = await db.Queryable<WorkflowTask>().Where(x => x.Id == taskId).FirstAsync();
        if (task == null || task.Status != WorkflowTaskStatuses.Pending)
            throw new UserFriendlyException("待办不存在或已处理。");
        if (!await CanHandleAsync(task, userId)) throw new UserFriendlyException("当前用户无权处理该待办。");

        var instance = await db.Queryable<WorkflowInstance>().Where(x => x.Id == task.InstanceId).FirstAsync();
        if (instance == null || instance.Status != WorkflowInstanceStatuses.Running)
            throw new UserFriendlyException("流程实例已结束。");

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            await db.Updateable<WorkflowTask>()
                .SetColumns(x => new WorkflowTask
                {
                    Status = WorkflowTaskStatuses.Completed,
                    Action = action,
                    Comment = string.IsNullOrWhiteSpace(comment) ? null : comment.Trim(),
                    OperatorId = userId,
                    HandledAt = now
                })
                .Where(x => x.Id == taskId && x.Status == WorkflowTaskStatuses.Pending)
                .ExecuteCommandAsync();

            if (action == WorkflowActions.Reject)
            {
                await db.Updateable<WorkflowInstance>()
                    .SetColumns(x => new WorkflowInstance
                    {
                        Status = WorkflowInstanceStatuses.Rejected,
                        CompletedAt = now
                    })
                    .Where(x => x.Id == instance.Id)
                    .ExecuteCommandAsync();
                await NotifyBusinessStatusAsync(
                    instance.Id,
                    instance.BizType,
                    instance.BizId,
                    WorkflowInstanceStatuses.Rejected,
                    now,
                    userId);
            }
            else
            {
                var variables = string.IsNullOrWhiteSpace(instance.Variables)
                    ? new Dictionary<string, JsonElement>()
                    : JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(instance.Variables) ?? [];
                var next = graphEngine.FindNextStep(instance.GraphSnapshot, task.NodeId, variables);
                if (next.Ended)
                {
                    await db.Updateable<WorkflowInstance>()
                        .SetColumns(x => new WorkflowInstance
                        {
                            CurrentNodeId = null,
                            CurrentNodeName = null,
                            Status = WorkflowInstanceStatuses.Approved,
                            CompletedAt = now
                        })
                        .Where(x => x.Id == instance.Id)
                        .ExecuteCommandAsync();
                    await NotifyBusinessStatusAsync(
                        instance.Id,
                        instance.BizType,
                        instance.BizId,
                        WorkflowInstanceStatuses.Approved,
                        now,
                        userId);
                }
                else
                {
                    await db.Updateable<WorkflowInstance>()
                        .SetColumns(x => new WorkflowInstance
                        {
                            CurrentNodeId = next.NodeId,
                            CurrentNodeName = next.NodeName
                        })
                        .Where(x => x.Id == instance.Id)
                        .ExecuteCommandAsync();
                    await db.Insertable(CreateTask(instance.Id, next, now)).ExecuteCommandAsync();
                }
            }

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task CancelAsync(Guid instanceId, Guid userId, string? comment = null)
    {
        var instance = await db.Queryable<WorkflowInstance>()
            .Where(x => x.Id == instanceId)
            .FirstAsync();
        if (instance == null || instance.Status != WorkflowInstanceStatuses.Running)
            throw new UserFriendlyException("流程实例不存在或已结束。");
        if (instance.StarterId != userId)
            throw new UserFriendlyException("只能撤销自己发起的流程。");

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            await db.Updateable<WorkflowInstance>()
                .SetColumns(x => new WorkflowInstance
                {
                    Status = WorkflowInstanceStatuses.Cancelled,
                    CompletedAt = now
                })
                .Where(x => x.Id == instance.Id && x.Status == WorkflowInstanceStatuses.Running)
                .ExecuteCommandAsync();
            await db.Updateable<WorkflowTask>()
                .SetColumns(x => new WorkflowTask
                {
                    Status = WorkflowTaskStatuses.Completed,
                    Action = "cancel",
                    Comment = string.IsNullOrWhiteSpace(comment) ? "发起人撤销流程" : comment.Trim(),
                    OperatorId = userId,
                    HandledAt = now
                })
                .Where(x => x.InstanceId == instance.Id && x.Status == WorkflowTaskStatuses.Pending)
                .ExecuteCommandAsync();
            await NotifyBusinessStatusAsync(
                instance.Id,
                instance.BizType,
                instance.BizId,
                WorkflowInstanceStatuses.Cancelled,
                now,
                userId);
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task<bool> CanHandleAsync(WorkflowTask task, Guid userId)
    {
        if (task.AssigneeType == WorkflowAssigneeTypes.User)
            return string.Equals(task.AssigneeId, userId.ToString(), StringComparison.OrdinalIgnoreCase);
        if (task.AssigneeType != WorkflowAssigneeTypes.Role) return false;
        var roleKeys = await GetUserRoleKeysAsync(userId);
        return roleKeys.Contains(task.AssigneeId, StringComparer.OrdinalIgnoreCase);
    }

    private async Task<List<string>> GetUserRoleKeysAsync(Guid userId)
    {
        var roleIds = await db.Queryable<SUserRole>()
            .Where(x => x.UserId == userId)
            .Select(x => x.RoleId)
            .ToListAsync();
        if (roleIds.Count == 0) return [];
        var roles = await db.Queryable<SRole>()
            .Where(x => roleIds.Contains(x.Id) && x.Enabled)
            .Select(x => new { x.Id, x.Code })
            .ToListAsync();
        return roles.SelectMany(x => new[] { x.Id.ToString(), x.Code }).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
    }

    private async Task NotifyBusinessStatusAsync(
        Guid instanceId,
        string bizType,
        string bizId,
        string status,
        DateTime changedAt,
        Guid? operatorUserId)
    {
        foreach (var handler in businessHandlers.Where(x => x.CanHandle(bizType)))
        {
            await handler.HandleStatusChangedAsync(new WorkflowBusinessStatusChangedContext
            {
                InstanceId = instanceId,
                OperatorUserId = operatorUserId,
                BizType = bizType,
                BizId = bizId,
                Status = status,
                ChangedAt = changedAt
            });
        }
    }

    private async Task FillStarterInfoAsync(List<WorkflowTaskDto> items)
    {
        if (items.Count == 0) return;
        var map = await GetStarterInfoAsync(items.Select(x => x.StarterId));
        foreach (var item in items)
        {
            if (!map.TryGetValue(item.StarterId, out var starter)) continue;
            item.StarterName = starter.Name;
            item.StarterAvatar = starter.Avatar;
        }
    }

    private async Task FillStarterInfoAsync(List<WorkflowInstanceDto> items)
    {
        if (items.Count == 0) return;
        var map = await GetStarterInfoAsync(items.Select(x => x.StarterId));
        foreach (var item in items)
        {
            if (!map.TryGetValue(item.StarterId, out var starter)) continue;
            item.StarterName = starter.Name;
            item.StarterAvatar = starter.Avatar;
        }
    }

    private async Task<Dictionary<Guid, WorkflowStarterInfo>> GetStarterInfoAsync(IEnumerable<Guid> starterIds)
    {
        var ids = starterIds.Distinct().ToList();
        var rows = await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => ids.Contains(user.Id))
            .Select((user, info) => new WorkflowStarterInfo
            {
                UserId = user.Id,
                Name = info.Name ?? info.Nickname ?? user.LoginName,
                Avatar = info.Avatar
            })
            .ToListAsync();
        return rows.ToDictionary(x => x.UserId);
    }

    private static WorkflowTask CreateTask(Guid instanceId, WorkflowGraphStep step, DateTime now) => new()
    {
        Id = IdGenerator.New(),
        InstanceId = instanceId,
        NodeId = step.NodeId!,
        TaskName = step.NodeName!,
        AssigneeType = step.AssigneeType!,
        AssigneeId = step.AssigneeId!,
        Status = WorkflowTaskStatuses.Pending,
        FieldPermissions = step.FieldPermissions,
        CreatedAt = now
    };

    private static string NormalizePriority(string value)
    {
        var priority = value.Trim().ToLowerInvariant();
        return priority is WorkflowPriorities.Urgent or WorkflowPriorities.Critical ? priority : WorkflowPriorities.Normal;
    }

    private sealed class WorkflowStarterInfo
    {
        public Guid UserId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Avatar { get; set; }
    }
}
