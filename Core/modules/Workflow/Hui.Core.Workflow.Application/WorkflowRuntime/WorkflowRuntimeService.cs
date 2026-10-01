using System.Text.Json;
using System.Text.Json.Nodes;
using Hui.Core.Paging;
using Hui.Core.UnitOfWork;
using Hui.Core.Workflow.Entities;
using Hui.Core.System.Entities;
using Hui.Core.System.Security;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow;

// W2 Runtime 第一批：Business Bound 启动链路。见 docs/开发进度/公共/WorkflowV2-W2-Runtime.md。
public sealed class WorkflowRuntimeService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IEnumerable<IWorkflowBusinessBinding> bindings,
    IWorkflowApplicationRouteResolver routeResolver) : ITransientDependency, IWorkflowRuntime
{
    private const int MaxFlowHops = 64;

    public async Task<WorkflowInstanceView?> GetInstanceViewAsync(Guid instanceId, Guid userId)
    {
        var instance = await db.Queryable<WorkflowInstance>().Where(x => x.Id == instanceId).FirstAsync();
        if (instance == null) return null;
        var involved = await db.Queryable<WorkflowTaskActor, WorkflowTask>((actor, task) => actor.TaskId == task.Id)
            .Where((actor, task) => task.InstanceId == instanceId && actor.UserId == userId)
            .AnyAsync();
        if (!involved && instance.StarterId != userId && !await IsMonitorAsync(userId)) return null;

        var tasks = await db.Queryable<WorkflowTask>()
            .Where(x => x.InstanceId == instanceId)
            .OrderBy(x => x.CreatedAt)
            .ToListAsync();
        var taskIds = tasks.Select(x => x.Id).ToList();
        var actors = taskIds.Count == 0
            ? []
            : await db.Queryable<WorkflowTaskActor>()
                .Where(x => taskIds.Contains(x.TaskId))
                .ToListAsync();
        var userInfos = await db.Queryable<SUserInfo>()
            .Where(x => taskIds.SelectMany(t => actors.Where(a => a.TaskId == t.Id).Select(a => a.UserId))
                .Distinct().Contains(x.UserId) || x.UserId == instance.StarterId)
            .Select(x => new { x.UserId, x.Nickname })
            .ToListAsync();
        var nicknames = userInfos.ToDictionary(x => x.UserId, x => x.Nickname);

        return new WorkflowInstanceView
        {
            Id = instance.Id,
            InstanceNo = instance.InstanceNo,
            Title = instance.Title,
            Status = instance.Status,
            BizType = instance.BizType,
            BizId = instance.BizId,
            StarterName = nicknames.GetValueOrDefault(instance.StarterId),
            StartedAt = instance.StartedAt,
            CompletedAt = instance.CompletedAt,
            Tasks = tasks.Select(task => new WorkflowInstanceTaskView
            {
                Id = task.Id,
                TaskName = task.TaskName,
                ApprovalMode = task.ApprovalMode,
                Status = task.Status,
                CreatedAt = task.CreatedAt,
                CompletedAt = task.CompletedAt,
                Actors = actors.Where(x => x.TaskId == task.Id).Select(x => new WorkflowInstanceTaskActorView
                {
                    UserId = x.UserId,
                    UserName = nicknames.GetValueOrDefault(x.UserId),
                    Status = x.Status,
                    Action = x.Action,
                    Comment = x.Comment,
                    HandledAt = x.HandledAt
                }).ToList()
            }).ToList()
        };
    }

    public async Task<PageResult<WorkflowInstanceMonitorView>> GetMonitorListAsync(WorkflowInstanceMonitorQuery input)
    {
        RefAsync<int> total = 0;
        var keyword = input.Keyword?.Trim();
        var rows = await db.Queryable<WorkflowInstance>()
            .WhereIF(!string.IsNullOrEmpty(input.Status), x => x.Status == input.Status!.Trim().ToUpperInvariant())
            .WhereIF(!string.IsNullOrEmpty(input.BizType), x => x.BizType == input.BizType!.Trim().ToLowerInvariant())
            .WhereIF(!string.IsNullOrEmpty(input.BusinessSystemCode),
                x => x.BusinessSystemCode == input.BusinessSystemCode!.Trim().ToLowerInvariant())
            .WhereIF(!string.IsNullOrEmpty(keyword),
                x => x.Title.Contains(keyword!) || x.InstanceNo.Contains(keyword!) || x.BizId.Contains(keyword!))
            .OrderBy(x => x.StartedAt, OrderByType.Desc)
            .Select(x => new WorkflowInstanceMonitorView
            {
                Id = x.Id,
                InstanceNo = x.InstanceNo,
                Title = x.Title,
                Status = x.Status,
                BusinessSystemCode = x.BusinessSystemCode,
                BizType = x.BizType,
                BizId = x.BizId,
                StartedAt = x.StartedAt,
                CompletedAt = x.CompletedAt
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<WorkflowInstanceMonitorView>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    private Task<bool> IsMonitorAsync(Guid userId) =>
        db.Queryable<SUserRole, SRole, SRoleFixed, SFixedRole>((userRole, role, roleFixed, fixedRole) =>
                userRole.RoleId == role.Id && role.Id == roleFixed.RoleId && roleFixed.FixedRoleId == fixedRole.Id)
            .Where((userRole, role, roleFixed, fixedRole) =>
                userRole.UserId == userId && role.Enabled && fixedRole.Code == FixedRoleCodes.Administrator)
            .AnyAsync();

    public async Task<WorkflowStartResult> StartBusinessAsync(StartWorkflowBusinessInput input)
    {
        var bizType = input.BizType?.Trim().ToLowerInvariant()
            ?? throw new UserFriendlyException("bizType 不能为空。");
        var bizId = input.BizId?.Trim()
            ?? throw new UserFriendlyException("bizId 不能为空。");
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("commandId 不能为空。");

        var replayed = await db.Queryable<WorkflowInstance>()
            .Where(x => x.CommandId == input.CommandId)
            .Select(x => new { x.Id, x.InstanceNo, x.ApplicationId, x.ApplicationVersionId })
            .FirstAsync();
        if (replayed != null)
        {
            return new WorkflowStartResult
            {
                InstanceId = replayed.Id,
                InstanceNo = replayed.InstanceNo,
                ApplicationId = replayed.ApplicationId,
                ApplicationVersionId = replayed.ApplicationVersionId,
                Replayed = true
            };
        }

        var binding = bindings.FirstOrDefault(x => x.CanHandle(bizType))
            ?? throw new UserFriendlyException($"业务类型 {bizType} 没有可用的 Workflow Business Binding。");
        var businessContext = new WorkflowBusinessContext
        {
            BizType = bizType,
            BizId = bizId,
            UserId = input.StarterId,
            OrganizationId = input.OrganizationId
        };
        await binding.ValidateBeforeStartAsync(businessContext);

        var route = await routeResolver.ResolveAsync(new ResolveWorkflowApplicationInput
        {
            BizType = bizType,
            OrganizationId = input.OrganizationId,
            Context = JsonSerializer.SerializeToElement(new JsonObject())
        });

        var version = await db.Queryable<WorkflowApplicationVersion>()
            .Where(x => x.Id == route.ApplicationVersionId)
            .Select(x => new { x.RuntimeDefinition })
            .FirstAsync()
            ?? throw new UserFriendlyException("Workflow Application Version 不存在或已被移除。");
        var runtime = JsonNode.Parse(version.RuntimeDefinition) as JsonObject
            ?? throw new UserFriendlyException("Workflow Runtime Definition 不是 JSON 对象。");

        var startContext = await binding.GetStartContextAsync(businessContext);
        var now = DateTime.UtcNow;

        await unitOfWork.BeginAsync();
        try
        {
            var instanceId = IdGenerator.New();
            var instance = new WorkflowInstance
            {
                Id = instanceId,
                InstanceNo = $"WF{now:yyyyMMdd}{instanceId.ToString("N")[16..]}",
                ApplicationId = route.ApplicationId,
                ApplicationVersionId = route.ApplicationVersionId,
                BusinessSystemCode = (await db.Queryable<WorkflowApplication>()
                        .Where(x => x.Id == route.ApplicationId)
                        .Select(x => new { x.BusinessSystemCode }).FirstAsync())?.BusinessSystemCode ?? string.Empty,
                OrgId = startContext.OrganizationId ?? input.OrganizationId,
                BizType = bizType,
                BizId = bizId,
                Title = startContext.Title,
                StarterId = input.StarterId,
                Status = WorkflowInstanceStatuses.Running,
                Variables = JsonSerializer.Serialize(startContext.Variables, ContractJsonOptions.Value),
                CommandId = input.CommandId,
                StartedAt = now
            };
            await db.Insertable(instance).ExecuteCommandAsync();

            var executionId = IdGenerator.New();
            await db.Insertable(new WorkflowExecution
            {
                Id = executionId,
                InstanceId = instanceId,
                CurrentNodeId = null,
                State = "running",
                CreatedAt = now
            }).ExecuteCommandAsync();

            await AppendEventAsync(instanceId, "instance_started", null,
                new JsonObject { ["bizType"] = bizType, ["bizId"] = bizId, ["title"] = startContext.Title },
                input.StarterId, now);

            var walk = await WalkAsync(instanceId, executionId, runtime, startContext, input.StarterId, now);

            await db.Insertable(new WorkflowBusinessLink
            {
                Id = IdGenerator.New(),
                BizType = bizType,
                BizId = bizId,
                Purpose = "approval",
                ApplicationId = route.ApplicationId,
                ApplicationVersionId = route.ApplicationVersionId,
                InstanceId = instanceId,
                Status = walk.Completed ? "completed" : "running",
                CreatedAt = now,
                CompletedAt = walk.Completed ? now : null
            }).ExecuteCommandAsync();

            var lifecycle = bindings.OfType<IWorkflowBusinessLifecycleHandler>()
                .FirstOrDefault(x => x.CanHandle(bizType));
            var lifecycleContext = new WorkflowBusinessLifecycleContext
            {
                InstanceId = instanceId,
                ApplicationId = route.ApplicationId,
                ApplicationVersionId = route.ApplicationVersionId,
                BizType = bizType,
                BizId = bizId,
                Purpose = "approval",
                OperatorUserId = input.StarterId,
                OccurredAt = now,
                ProcessVariables = startContext.Variables
            };
            if (lifecycle != null)
            {
                await lifecycle.OnStartedAsync(lifecycleContext);
                if (walk.Completed)
                {
                    lifecycleContext.Action = WorkflowActions.Approve;
                    await lifecycle.OnCompletedAsync(lifecycleContext);
                }
            }

            await unitOfWork.CommitAsync();
            return new WorkflowStartResult
            {
                InstanceId = instanceId,
                InstanceNo = instance.InstanceNo,
                ApplicationId = route.ApplicationId,
                ApplicationVersionId = route.ApplicationVersionId,
                RouteId = route.RouteId,
                PendingTaskId = walk.PendingTaskId
            };
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private sealed record FlowNode(string Key, string Type, string Name, JsonObject Properties);

    private sealed record FlowWalkResult(Guid? PendingTaskId, bool Completed);

    private async Task<FlowWalkResult> WalkAsync(
        Guid instanceId,
        Guid executionId,
        JsonObject runtime,
        WorkflowBusinessStartContext startContext,
        Guid starterId,
        DateTime now)
    {
        var nodes = (runtime["nodes"] as JsonArray ?? []).OfType<JsonObject>()
            .Select(x => new FlowNode(
                x["key"]?.GetValue<string>() ?? string.Empty,
                x["type"]?.GetValue<string>() ?? string.Empty,
                x["name"]?.GetValue<string>() ?? string.Empty,
                x["properties"] as JsonObject ?? []))
            .Where(x => !string.IsNullOrWhiteSpace(x.Key))
            .ToDictionary(x => x.Key, StringComparer.OrdinalIgnoreCase);
        var edges = (runtime["edges"] as JsonArray ?? []).OfType<JsonObject>()
            .Select(x => new
            {
                Source = x["source"]?.GetValue<string>() ?? string.Empty,
                Target = x["target"]?.GetValue<string>() ?? string.Empty,
                Rule = x["rule"] as JsonObject,
                IsDefault = x["isDefault"]?.GetValue<bool>() ?? false
            }).ToList();
        if (nodes.Count == 0) throw new UserFriendlyException("Workflow Runtime Definition 缺少节点。");

        var context = BuildFlowContext(startContext, starterId);
        var sequence = 0;
        var current = nodes.Values.FirstOrDefault(x => x.Type == "start")
            ?? throw new UserFriendlyException("流程缺少开始节点。");

        for (var hop = 0; hop < MaxFlowHops; hop++)
        {
            await EnterNodeAsync(instanceId, executionId, current, ++sequence, now);
            var outgoing = edges.Where(x => string.Equals(x.Source, current.Key, StringComparison.OrdinalIgnoreCase)).ToList();
            if (outgoing.Count == 0)
                throw new UserFriendlyException($"流程节点 {current.Name} 没有出线，无法继续推进。");

            FlowNode next;
            if (current.Type == "exclusiveGateway")
            {
                var edge = outgoing.FirstOrDefault(x =>
                        x.Rule is { Count: > 0 } && WorkflowRuleRuntimeEvaluator.Evaluate(x.Rule, context))
                    ?? outgoing.FirstOrDefault(x => x.IsDefault)
                    ?? throw new UserFriendlyException($"条件网关 {current.Name} 没有命中的分支，请检查流程配置。");
                next = nodes.GetValueOrDefault(edge.Target)
                    ?? throw new UserFriendlyException($"流程连线目标节点不存在：{edge.Target}。");
            }
            else
            {
                if (outgoing.Count > 1)
                    throw new UserFriendlyException($"流程节点 {current.Name} 存在多条出线，需要分支请使用条件网关。");
                next = nodes.GetValueOrDefault(outgoing[0].Target)
                    ?? throw new UserFriendlyException($"流程连线目标节点不存在：{outgoing[0].Target}。");
            }

            if (next.Type == "end")
            {
                await EnterNodeAsync(instanceId, executionId, next, ++sequence, now, close: true);
                await CompleteInstanceAsync(instanceId, executionId, now);
                return new FlowWalkResult(null, Completed: true);
            }

            if (next.Type == "approval")
            {
                var nodeInstanceId = await EnterNodeAsync(instanceId, executionId, next, ++sequence, now);
                var taskId = await CreateTaskAsync(instanceId, next, nodeInstanceId, context, now);
                return new FlowWalkResult(taskId, Completed: false);
            }

            if (next.Type == "exclusiveGateway")
            {
                current = next;
                continue;
            }

            throw new UserFriendlyException($"流程节点 {next.Name} 的类型 {next.Type} 在 W2 第一批暂不支持运行。");
        }

        throw new UserFriendlyException("流程推进超过最大步数，请检查流程定义。");
    }

    private async Task<Guid> EnterNodeAsync(
        Guid instanceId, Guid executionId, FlowNode node, int sequence, DateTime now, bool close = false)
    {
        var nodeInstanceId = IdGenerator.New();
        await db.Insertable(new WorkflowNodeInstance
        {
            Id = nodeInstanceId,
            InstanceId = instanceId,
            ExecutionId = executionId,
            NodeId = node.Key,
            NodeType = node.Type,
            NodeName = node.Name,
            Sequence = sequence,
            Status = close ? "completed" : "running",
            EnteredAt = now,
            CompletedAt = close ? now : null
        }).ExecuteCommandAsync();
        await AppendEventAsync(instanceId, "node_entered", node.Key,
            new JsonObject { ["nodeType"] = node.Type, ["nodeName"] = node.Name }, null, now);
        return nodeInstanceId;
    }

    private async Task<Guid> CreateTaskAsync(
        Guid instanceId, FlowNode node, Guid nodeInstanceId, JsonElement context, DateTime now)
    {
        var assignees = ResolveAssignees(node, context);
        var approvalMode = node.Properties["approvalMode"]?.GetValue<string>()?.Trim().ToLowerInvariant();
        var task = new WorkflowTask
        {
            Id = IdGenerator.New(),
            InstanceId = instanceId,
            NodeInstanceId = nodeInstanceId,
            TaskName = node.Name,
            ApprovalMode = approvalMode == WorkflowNodeApprovalModes.All
                ? WorkflowNodeApprovalModes.All
                : WorkflowNodeApprovalModes.Any,
            Status = WorkflowTaskStatuses.Pending,
            FieldPermissions = node.Properties["fieldPermissions"] is { } permissions
                ? permissions.ToJsonString()
                : null,
            CreatedAt = now
        };
        await db.Insertable(task).ExecuteCommandAsync();

        var actorSequence = 0;
        await db.Insertable(assignees.Select(userId => new WorkflowTaskActor
        {
            Id = IdGenerator.New(),
            TaskId = task.Id,
            UserId = userId,
            ActorType = "approver",
            Sequence = ++actorSequence,
            Status = "pending"
        }).ToList()).ExecuteCommandAsync();

        await AppendEventAsync(instanceId, "task_created", node.Key,
            new JsonObject
            {
                ["taskId"] = task.Id,
                ["approvalMode"] = task.ApprovalMode,
                ["actors"] = new JsonArray(assignees.Select(x => (JsonNode?)JsonValue.Create(x)).ToArray())
            }, null, now);
        return task.Id;
    }

    private List<Guid> ResolveAssignees(FlowNode node, JsonElement context)
    {
        var userIds = new List<Guid>();
        var roleId = node.Properties["roleId"]?.GetValue<string>();
        if (Guid.TryParse(roleId, out var roleGuid))
        {
            userIds = db.Queryable<SUserRole, SRole>((userRole, role) =>
                    userRole.RoleId == role.Id)
                .Where((userRole, role) => userRole.RoleId == roleGuid && role.Enabled)
                .Select((userRole, role) => userRole.UserId)
                .Distinct().ToList();
        }

        if (userIds.Count == 0 && node.Properties["userIds"] is JsonArray fixedUsers)
        {
            userIds = fixedUsers.OfType<JsonValue>()
                .Select(x => Guid.TryParse(x.GetValue<string>(), out var userId) ? userId : Guid.Empty)
                .Where(x => x != Guid.Empty).ToList();
        }

        if (userIds.Count == 0)
            throw new UserFriendlyException($"审批节点 {node.Name} 无法解析审批人，请检查流程配置。");
        return userIds.Distinct().ToList();
    }

    private async Task CompleteInstanceAsync(Guid instanceId, Guid executionId, DateTime now)
    {
        await db.Updateable<WorkflowExecution>()
            .SetColumns(x => new WorkflowExecution { State = "completed", CurrentNodeId = null, CompletedAt = now })
            .Where(x => x.Id == executionId)
            .ExecuteCommandAsync();
        await db.Updateable<WorkflowInstance>()
            .SetColumns(x => new WorkflowInstance
            {
                Status = WorkflowInstanceStatuses.Approved,
                CompletedAt = now,
                CurrentSummary = "流程已完成"
            })
            .Where(x => x.Id == instanceId)
            .ExecuteCommandAsync();
        await AppendEventAsync(instanceId, "instance_completed", null, null, null, now);
    }

    private Task AppendEventAsync(
        Guid instanceId, string eventType, string? nodeKey, JsonObject? payload, Guid? operatorUserId, DateTime now) =>
        db.Insertable(new WorkflowEvent
        {
            Id = IdGenerator.New(),
            InstanceId = instanceId,
            EventType = eventType,
            NodeKey = nodeKey,
            Payload = payload?.ToJsonString(),
            OperatorUserId = operatorUserId,
            OccurredAt = now
        }).ExecuteCommandAsync();

    private static JsonElement BuildFlowContext(WorkflowBusinessStartContext startContext, Guid starterId)
    {
        var root = new JsonObject();
        foreach (var (key, value) in startContext.Variables) root[key] = JsonNode.Parse(value.GetRawText());
        root["business"] = JsonNode.Parse(JsonSerializer.Serialize(startContext.Variables, ContractJsonOptions.Value));
        root["starter"] = new JsonObject
        {
            ["userId"] = starterId.ToString(),
            ["departmentId"] = startContext.DepartmentId?.ToString(),
            ["organizationId"] = startContext.OrganizationId?.ToString()
        };
        root["system"] = new JsonObject
        {
            ["currentDate"] = DateTime.UtcNow.ToString("yyyy-MM-dd"),
            ["currentDateTime"] = DateTime.UtcNow.ToString("O")
        };
        using var document = JsonDocument.Parse(root.ToJsonString());
        return document.RootElement.Clone();
    }

    private static readonly Lazy<JsonSerializerOptions> ContractJsonOptions =
        new(() => new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase });
}
