using System.Text.Json;
using System.Text.Json.Nodes;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.UnitOfWork;
using Hui.Core.Workflow.Entities;
using Hui.Core.System.Entities;
using Hui.Core.System.Security;
using Hui.Core.System.Users;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow;

// W2 Runtime 第一批：Business Bound 启动链路。见 docs/开发进度/公共/WorkflowV2-W2-Runtime.md。
[ExposeServices(typeof(IWorkflowRuntime), typeof(WorkflowRuntimeService))]
public sealed class WorkflowRuntimeService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IEnumerable<IWorkflowBusinessBinding> bindings,
    IWorkflowApplicationRouteResolver routeResolver,
    IWorkItemProjectionWriter workItemProjectionWriter,
    WorkflowDynamicFormRuntimeValidator dynamicFormValidator) : ITransientDependency, IWorkflowRuntime
{
    private const int MaxFlowHops = 64;

    public async Task<WorkflowInstanceView?> GetInstanceViewAsync(Guid instanceId, Guid userId)
    {
        var instance = await db.Queryable<WorkflowInstance>().Where(x => x.Id == instanceId).FirstAsync();
        if (instance == null) return null;
        var applicationType = await db.Queryable<WorkflowApplication>()
            .Where(x => x.Id == instance.ApplicationId)
            .Select(x => x.ApplicationType)
            .FirstAsync() ?? string.Empty;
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
        var involvedUserIds = actors.Select(a => a.UserId).Append(instance.StarterId).Distinct().ToList();
        var userInfos = await db.Queryable<SUserInfo>()
            .Where(x => involvedUserIds.Contains(x.UserId))
            .Select(x => new { x.UserId, x.Nickname })
            .ToListAsync();
        var nicknames = userInfos.ToDictionary(x => x.UserId, x => x.Nickname);

        return new WorkflowInstanceView
        {
            Id = instance.Id,
            ApplicationId = instance.ApplicationId,
            ApplicationType = applicationType,
            BusinessSystemCode = instance.BusinessSystemCode,
            InstanceNo = instance.InstanceNo,
            Title = instance.Title,
            Status = instance.Status,
            BizType = instance.BizType,
            BizId = instance.BizId,
            StarterId = instance.StarterId,
            StarterName = nicknames.GetValueOrDefault(instance.StarterId),
            StartedAt = instance.StartedAt,
            CompletedAt = instance.CompletedAt,
            Tasks = tasks.Select(task => new WorkflowInstanceTaskView
            {
                Id = task.Id,
                TaskType = actors.Any(x => x.TaskId == task.Id && x.ActorType == WorkflowTaskActorTypes.Starter)
                    ? "starterRevision"
                    : "approval",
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

    public async Task<List<WorkflowTimelineItem>> GetTimelineAsync(Guid instanceId, Guid userId)
    {
        var instance = await db.Queryable<WorkflowInstance>().Where(x => x.Id == instanceId).FirstAsync();
        if (instance == null) return [];
        var involved = await db.Queryable<WorkflowTaskActor, WorkflowTask>((actor, task) => actor.TaskId == task.Id)
            .Where((actor, task) => task.InstanceId == instanceId && actor.UserId == userId)
            .AnyAsync();
        if (!involved && instance.StarterId != userId && !await IsMonitorAsync(userId)) return [];

        var events = await db.Queryable<WorkflowEvent>()
            .Where(x => x.InstanceId == instanceId)
            .OrderBy(x => x.Sequence)
            .ToListAsync();
        if (events.Count == 0) return [];

        var userIds = events.Where(x => x.OperatorUserId.HasValue)
            .Select(x => x.OperatorUserId!.Value)
            .Distinct().ToList();
        var userNames = userIds.Count == 0 ? new Dictionary<Guid, string?>() :
            (await db.Queryable<SUserInfo>()
                .Where(x => userIds.Contains(x.UserId))
                .Select(x => new { x.UserId, x.Nickname })
                .ToListAsync())
            .ToDictionary(x => x.UserId, x => x.Nickname);

        var list = new List<WorkflowTimelineItem>(events.Count);
        foreach (var ev in events)
        {
            var (desc, comment) = ParseEventDescription(ev);
            list.Add(new WorkflowTimelineItem
            {
                Sequence = ev.Sequence,
                EventType = ev.EventType,
                NodeKey = ev.NodeKey,
                OperatorUserId = ev.OperatorUserId,
                OperatorName = ev.OperatorUserId.HasValue ? userNames.GetValueOrDefault(ev.OperatorUserId.Value) : null,
                Description = desc,
                Comment = comment,
                OccurredAt = ev.OccurredAt
            });
        }
        return list;
    }

    private static (string Description, string? Comment) ParseEventDescription(WorkflowEvent ev)
    {
        JsonObject? payload = null;
        if (!string.IsNullOrWhiteSpace(ev.Payload))
        {
            try { payload = JsonNode.Parse(ev.Payload) as JsonObject; } catch { }
        }

        var comment = payload?["comment"]?.GetValue<string>();
        return ev.EventType switch
        {
            "instance_started" => ("发起流程", comment),
            "node_entered" => ($"进入节点: {payload?["nodeName"]?.GetValue<string>() ?? ev.NodeKey}", comment),
            "task_created" => ("生成待办任务", comment),
            "task_handled" => (payload?["action"]?.GetValue<string>() switch
            {
                WorkflowActions.Reject => "审批驳回",
                WorkflowActions.ReturnToStarter => "退回发起人修改",
                WorkflowActions.Resubmit => "发起人重新提交",
                _ => "审批通过"
            }, comment),
            "task_completed" => ("任务完成", comment),
            "instance_returned" => ("退回发起人修改", comment),
            "instance_resubmitted" => ("发起人重新提交", comment),
            "instance_completed" => ("流程完成", comment),
            "instance_rejected" => ("流程已驳回", comment),
            "instance_cancelled" => ("流程已撤销", comment),
            "instance_terminated" => ("流程已终止", comment),
            _ => (ev.EventType, comment)
        };
    }

    public async Task<PageResult<WorkflowInstanceMonitorView>> GetMonitorListAsync(WorkflowInstanceMonitorQuery input)
    {
        RefAsync<int> total = 0;
        var keyword = input.Keyword?.Trim();
        var rows = await db.Queryable<WorkflowInstance>()
            .WhereIF(!string.IsNullOrEmpty(input.Status), x => x.Status == input.Status!.Trim().ToLowerInvariant())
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

    public async Task TerminateInstanceAsync(Guid instanceId, Guid userId, string? comment = null)
    {
        var instance = await db.Queryable<WorkflowInstance>()
            .Where(x => x.Id == instanceId)
            .FirstAsync();
        if (instance == null || instance.Status != WorkflowInstanceStatuses.Running)
            throw new UserFriendlyException("流程实例不存在或已结束。");

        var now = DateTime.UtcNow;
        var cleanComment = string.IsNullOrWhiteSpace(comment) ? "管理员终止流程" : comment.Trim();
        await unitOfWork.BeginAsync();
        try
        {
            var changed = await db.Updateable<WorkflowInstance>()
                .SetColumns(x => new WorkflowInstance
                {
                    Status = WorkflowInstanceStatuses.Terminated,
                    CompletedAt = now,
                    CurrentSummary = cleanComment
                })
                .Where(x => x.Id == instanceId && x.Status == WorkflowInstanceStatuses.Running)
                .ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("流程实例已由其他人处理。");

            await db.Updateable<WorkflowExecution>()
                .SetColumns(x => new WorkflowExecution { State = "terminated", CompletedAt = now })
                .Where(x => x.InstanceId == instanceId && x.State == "running")
                .ExecuteCommandAsync();
            await db.Updateable<WorkflowNodeInstance>()
                .SetColumns(x => new WorkflowNodeInstance { Status = "terminated", CompletedAt = now })
                .Where(x => x.InstanceId == instanceId && x.Status == "running")
                .ExecuteCommandAsync();
            await db.Updateable<WorkflowTask>()
                .SetColumns(x => new WorkflowTask { Status = WorkflowTaskStatuses.Cancelled, CompletedAt = now })
                .Where(x => x.InstanceId == instanceId && x.Status == WorkflowTaskStatuses.Pending)
                .ExecuteCommandAsync();

            var taskIds = await db.Queryable<WorkflowTask>()
                .Where(x => x.InstanceId == instanceId)
                .Select(x => x.Id)
                .ToListAsync();
            if (taskIds.Count > 0)
            {
                await db.Updateable<WorkflowTaskActor>()
                    .SetColumns(x => new WorkflowTaskActor { Status = "cancelled" })
                    .Where(x => taskIds.Contains(x.TaskId) && x.Status == "pending")
                    .ExecuteCommandAsync();
                await workItemProjectionWriter.CloseManyAsync(
                    WorkItemSources.Workflow,
                    taskIds.Select(x => x.ToString()).ToList(),
                    now);
            }

            await db.Updateable<WorkflowBusinessLink>()
                .SetColumns(x => new WorkflowBusinessLink { Status = "terminated", CompletedAt = now })
                .Where(x => x.InstanceId == instanceId)
                .ExecuteCommandAsync();
            await AppendEventAsync(instanceId, "instance_terminated", null,
                new JsonObject { ["comment"] = cleanComment, ["operatorUserId"] = userId.ToString() },
                userId, now);

            var lifecycle = bindings.OfType<IWorkflowBusinessLifecycleHandler>()
                .FirstOrDefault(x => x.CanHandle(instance.BizType));
            if (lifecycle != null)
            {
                await lifecycle.OnTerminatedAsync(new WorkflowBusinessLifecycleContext
                {
                    InstanceId = instance.Id,
                    ApplicationId = instance.ApplicationId,
                    ApplicationVersionId = instance.ApplicationVersionId,
                    BizType = instance.BizType,
                    BizId = instance.BizId,
                    Purpose = "approval",
                    OperatorUserId = userId,
                    Action = "terminate",
                    OccurredAt = now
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

    private Task<bool> IsMonitorAsync(Guid userId) =>
        db.Queryable<SUserRole, SRole, SRoleFixed, SFixedRole>((userRole, role, roleFixed, fixedRole) =>
                userRole.RoleId == role.Id && role.Id == roleFixed.RoleId && roleFixed.FixedRoleId == fixedRole.Id)
            .Where((userRole, role, roleFixed, fixedRole) =>
                userRole.UserId == userId && role.Enabled && fixedRole.Code == FixedRoleCodes.Administrator)
            .AnyAsync();

    public async Task<WorkflowStartResult> StartDynamicFormAsync(StartWorkflowDynamicFormInput input)
    {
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

        var source = await db.Queryable<WorkflowFormRecord, WorkflowApplication, WorkflowApplicationVersion>(
                (record, application, version) => record.ApplicationId == application.Id &&
                                                  record.ApplicationVersionId == version.Id)
            .Where((record, application, version) => record.Id == input.RecordId && record.OwnerUserId == input.StarterId)
            .Select((record, application, version) => new
            {
                RecordId = record.Id,
                record.OrganizationId,
                record.DepartmentId,
                RecordStatus = record.Status,
                RecordData = record.Data,
                RecordRevision = record.Revision,
                record.WorkflowInstanceId,
                ApplicationId = application.Id,
                application.ApplicationCode,
                application.ApplicationName,
                application.BusinessSystemCode,
                application.ApplicationType,
                application.Enabled,
                VersionId = version.Id,
                version.DataSchema,
                version.FormSchema,
                version.RuleSchema,
                version.RuntimeDefinition
            })
            .FirstAsync();
        if (source == null) throw new UserFriendlyException("动态表单记录不存在。");
        if (!source.Enabled || source.ApplicationType != WorkflowApplicationTypes.Dynamic)
            throw new UserFriendlyException("动态表单应用不存在或已停用。");
        if (source.RecordStatus != WorkflowFormRecordStatuses.Draft)
            throw new UserFriendlyException("只有草稿记录可以发起流程。");
        if (source.WorkflowInstanceId.HasValue)
            throw new UserFriendlyException("该申请已属于运行中的流程，请使用重新提交。");
        if (source.RecordRevision != input.ExpectedRevision)
            throw new UserFriendlyException("动态表单草稿已被其他位置修改，请重新加载后提交。");

        using var sourceData = JsonDocument.Parse(source.RecordData);
        var validated = dynamicFormValidator.Validate(
            source.DataSchema,
            source.FormSchema,
            source.RuleSchema,
            sourceData.RootElement,
            input.StarterId,
            source.OrganizationId,
            source.DepartmentId);
        var runtime = JsonNode.Parse(source.RuntimeDefinition) as JsonObject
            ?? throw new UserFriendlyException("Workflow Runtime Definition 不是 JSON 对象。");
        using var formDocument = JsonDocument.Parse(validated.DataJson);
        var startContext = new WorkflowBusinessStartContext
        {
            Title = source.ApplicationName,
            OrganizationId = source.OrganizationId,
            DepartmentId = source.DepartmentId,
            Variables = new Dictionary<string, JsonElement>
            {
                ["form"] = formDocument.RootElement.Clone()
            }
        };
        var now = DateTime.UtcNow;

        await unitOfWork.BeginAsync();
        try
        {
            var instanceId = IdGenerator.New();
            var instance = new WorkflowInstance
            {
                Id = instanceId,
                InstanceNo = $"WF{now:yyyyMMdd}{instanceId.ToString("N")[16..]}",
                ApplicationId = source.ApplicationId,
                ApplicationVersionId = source.VersionId,
                BusinessSystemCode = source.BusinessSystemCode,
                OrgId = source.OrganizationId,
                BizType = source.ApplicationCode,
                BizId = source.RecordId.ToString(),
                Title = source.ApplicationName,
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
                State = "running",
                CreatedAt = now
            }).ExecuteCommandAsync();

            await AppendEventAsync(instanceId, "instance_started", null,
                new JsonObject
                {
                    ["bizType"] = source.ApplicationCode,
                    ["bizId"] = source.RecordId.ToString(),
                    ["title"] = source.ApplicationName
                }, input.StarterId, now);

            var walk = await WalkAsync(instanceId, executionId, runtime, startContext, input.StarterId, now);
            var affected = await db.Updateable<WorkflowFormRecord>()
                .SetColumns(x => new WorkflowFormRecord
                {
                    Status = WorkflowFormRecordStatuses.Submitted,
                    Data = validated.DataJson,
                    WorkflowInstanceId = instanceId,
                    Revision = input.ExpectedRevision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == source.RecordId &&
                            x.OwnerUserId == input.StarterId &&
                            x.Status == WorkflowFormRecordStatuses.Draft &&
                            x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (affected != 1)
                throw new UserFriendlyException("动态表单草稿已被其他位置修改，请重新加载后提交。");

            await unitOfWork.CommitAsync();
            return new WorkflowStartResult
            {
                InstanceId = instanceId,
                InstanceNo = instance.InstanceNo,
                ApplicationId = source.ApplicationId,
                ApplicationVersionId = source.VersionId,
                PendingTaskId = walk.PendingTaskId
            };
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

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
                IsDefault = x["isDefault"]?.GetValue<bool>() ?? false,
                Priority = x["priority"]?.GetValue<int>() ?? 1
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
                var edge = outgoing
                    .Where(x => !x.IsDefault)
                    .OrderBy(x => x.Priority)
                    .FirstOrDefault(x => x.Rule is { Count: > 0 } && WorkflowRuleRuntimeEvaluator.Evaluate(x.Rule, context))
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
        var assignees = await ResolveAssigneesAsync(node);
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
        var instance = await db.Queryable<WorkflowInstance>().Where(x => x.Id == instanceId).FirstAsync()
            ?? throw new UserFriendlyException("流程实例不存在。");
        await SyncTaskWorkItemAsync(task, instance, assignees);
        return task.Id;
    }

    private Task SyncTaskWorkItemAsync(WorkflowTask task, WorkflowInstance instance, IEnumerable<Guid> assigneeUserIds) =>
        workItemProjectionWriter.UpsertAsync(new WorkItemProjectionInput
        {
            Source = WorkItemSources.Workflow,
            SourceItemId = task.Id.ToString(),
            OrgId = instance.OrgId,
            BusinessSystemCode = instance.BusinessSystemCode,
            BizType = instance.BizType,
            BizId = instance.BizId,
            ContextType = "workflow.instance",
            ContextId = instance.Id.ToString(),
            ContextCode = instance.InstanceNo,
            ContextName = instance.InstanceNo,
            Kind = WorkItemKinds.Approval,
            Title = instance.Title,
            Summary = string.IsNullOrWhiteSpace(instance.CurrentSummary) ? task.TaskName : instance.CurrentSummary,
            ActionLabel = $"待{task.TaskName}",
            Actions =
            [
                new WorkItemActionDto
                {
                    Code = WorkItemActionCodes.WorkflowTaskOpen,
                    Label = "办理审批",
                    Behavior = WorkItemActionBehaviors.Navigate,
                    IsPrimary = true
                },
                new WorkItemActionDto { Code = WorkItemActionCodes.WorkflowApprove, Label = "同意" },
                new WorkItemActionDto { Code = WorkItemActionCodes.WorkflowReject, Label = "驳回" }
            ],
            Priority = instance.Priority,
            DueAt = task.DueAt,
            CreatedAt = task.CreatedAt,
            Assignments = assigneeUserIds.Distinct().Select(assigneeUserId => new WorkItemAssignmentInput
            {
                AssigneeType = WorkItemAssigneeTypes.User,
                AssigneeId = assigneeUserId,
                OrgId = instance.OrgId,
                HandleMode = task.ApprovalMode == WorkflowNodeApprovalModes.Any
                    ? WorkItemHandleModes.SharedAny
                    : WorkItemHandleModes.Dedicated
            }).ToList()
        });

    private Task SyncReturnedFormWorkItemAsync(WorkflowTask task, WorkflowInstance instance) =>
        workItemProjectionWriter.UpsertAsync(new WorkItemProjectionInput
        {
            Source = WorkItemSources.Workflow,
            SourceItemId = task.Id.ToString(),
            OrgId = instance.OrgId,
            BusinessSystemCode = instance.BusinessSystemCode,
            BizType = instance.BizType,
            BizId = instance.BizId,
            ContextType = "workflow.instance",
            ContextId = instance.Id.ToString(),
            ContextCode = instance.InstanceNo,
            ContextName = instance.InstanceNo,
            Kind = WorkItemKinds.Task,
            Title = instance.Title,
            Summary = "申请已退回，请修改后重新提交",
            ActionLabel = "修改并重新提交",
            Actions =
            [
                new WorkItemActionDto
                {
                    Code = WorkItemActionCodes.WorkflowReturnedFormOpen,
                    Label = "继续修改",
                    Behavior = WorkItemActionBehaviors.Navigate,
                    IsPrimary = true
                }
            ],
            Priority = instance.Priority,
            CreatedAt = task.CreatedAt,
            Assignments =
            [
                new WorkItemAssignmentInput
                {
                    AssigneeType = WorkItemAssigneeTypes.User,
                    AssigneeId = instance.StarterId,
                    OrgId = instance.OrgId,
                    HandleMode = WorkItemHandleModes.Dedicated
                }
            ]
        });

    private async Task<List<Guid>> ResolveAssigneesAsync(FlowNode node)
    {
        var assigneeType = node.Properties["assigneeType"]?.GetValue<string>()?.Trim().ToLowerInvariant();
        if (!string.IsNullOrEmpty(assigneeType) && assigneeType is not ("role" or "users"))
            throw new UserFriendlyException($"审批节点 {node.Name} 的审批人类型不受支持。");
        var roleId = node.Properties["roleId"]?.GetValue<string>();
        var hasRole = Guid.TryParse(roleId, out var roleGuid) && roleGuid != Guid.Empty;
        if (assigneeType == "role" || string.IsNullOrEmpty(assigneeType) && hasRole)
        {
            if (!hasRole) throw new UserFriendlyException($"审批节点 {node.Name} 必须选择有效审批角色。");
            var roleUsers = await db.Queryable<SUserRole, SRole, SUser>((userRole, role, user) =>
                    userRole.RoleId == role.Id && userRole.UserId == user.Id)
                .Where((userRole, role, user) => userRole.RoleId == roleGuid && role.Enabled && user.State == UserStates.Active)
                .Select((userRole, role, user) => userRole.UserId)
                .Distinct().ToListAsync();
            if (roleUsers.Count > 0) return roleUsers;
            if (assigneeType == "role")
                throw new UserFriendlyException($"审批节点 {node.Name} 的角色没有可处理的启用用户。");
        }

        if (node.Properties["userIds"] is not JsonArray { Count: > 0 } fixedUsers)
            throw new UserFriendlyException($"审批节点 {node.Name} 无法解析审批人，请检查流程配置。");
        var userIds = new List<Guid>();
        foreach (var value in fixedUsers)
        {
            if (value is not JsonValue jsonValue || !jsonValue.TryGetValue<string>(out var text)
                || !Guid.TryParse(text, out var userId) || userId == Guid.Empty)
                throw new UserFriendlyException($"审批节点 {node.Name} 包含无效用户ID。");
            userIds.Add(userId);
        }
        var selectedUserIds = userIds.Distinct().ToList();
        var activeUserIds = await db.Queryable<SUser>()
            .Where(x => selectedUserIds.Contains(x.Id) && x.State == UserStates.Active).Select(x => x.Id).ToListAsync();
        if (activeUserIds.Count != selectedUserIds.Count)
            throw new UserFriendlyException($"审批节点 {node.Name} 包含已删除或停用的审批人，请先调整流程配置。");
        return selectedUserIds;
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

    public Task ApproveTaskAsync(Guid taskId, Guid userId, string? comment = null) =>
        HandleTaskActionAsync(taskId, userId, WorkflowActions.Approve, comment);

    public Task RejectTaskAsync(Guid taskId, Guid userId, string? comment = null) =>
        HandleTaskActionAsync(taskId, userId, WorkflowActions.Reject, comment);

    public async Task ReturnTaskToStarterAsync(Guid taskId, Guid userId, string? comment = null)
    {
        var task = await db.Queryable<WorkflowTask>().Where(x => x.Id == taskId).FirstAsync()
            ?? throw new UserFriendlyException("待办任务不存在。");
        if (task.Status != WorkflowTaskStatuses.Pending)
            throw new UserFriendlyException("待办任务已被处理或已结束。");

        var instance = await db.Queryable<WorkflowInstance>().Where(x => x.Id == task.InstanceId).FirstAsync()
            ?? throw new UserFriendlyException("流程实例不存在。");
        if (instance.Status != WorkflowInstanceStatuses.Running)
            throw new UserFriendlyException("流程实例已结束。");
        var applicationType = await db.Queryable<WorkflowApplication>()
            .Where(x => x.Id == instance.ApplicationId)
            .Select(x => x.ApplicationType)
            .FirstAsync();
        if (applicationType != WorkflowApplicationTypes.Dynamic)
            throw new UserFriendlyException("当前只支持动态表单流程退回发起人修改。");

        var actors = await db.Queryable<WorkflowTaskActor>().Where(x => x.TaskId == taskId).ToListAsync();
        var currentActor = actors.FirstOrDefault(x =>
            x.UserId == userId && x.ActorType == WorkflowTaskActorTypes.Approver && x.Status == "pending")
            ?? throw new UserFriendlyException("当前用户无权处理该待办或已处理。");
        if (!Guid.TryParse(instance.BizId, out var recordId))
            throw new UserFriendlyException("动态表单记录标识无效。");
        var record = await db.Queryable<WorkflowFormRecord>()
            .Where(x => x.Id == recordId && x.WorkflowInstanceId == instance.Id && x.OwnerUserId == instance.StarterId)
            .FirstAsync() ?? throw new UserFriendlyException("动态表单记录不存在。");
        if (record.Status != WorkflowFormRecordStatuses.Submitted)
            throw new UserFriendlyException("当前申请不在可退回状态。");
        var currentNode = await db.Queryable<WorkflowNodeInstance>()
            .Where(x => x.Id == task.NodeInstanceId)
            .FirstAsync() ?? throw new UserFriendlyException("节点实例不存在。");

        var now = DateTime.UtcNow;
        var cleanComment = string.IsNullOrWhiteSpace(comment) ? null : comment.Trim();
        await unitOfWork.BeginAsync();
        try
        {
            var handled = await db.Updateable<WorkflowTaskActor>()
                .SetColumns(x => new WorkflowTaskActor
                {
                    Status = "handled",
                    Action = WorkflowActions.ReturnToStarter,
                    Comment = cleanComment,
                    HandledAt = now
                })
                .Where(x => x.Id == currentActor.Id && x.Status == "pending")
                .ExecuteCommandAsync();
            if (handled != 1) throw new UserFriendlyException("待办状态已变化，请刷新后再操作。");

            await db.Updateable<WorkflowTaskActor>()
                .SetColumns(x => new WorkflowTaskActor { Status = "cancelled" })
                .Where(x => x.TaskId == taskId && x.Status == "pending")
                .ExecuteCommandAsync();
            await db.Updateable<WorkflowTask>()
                .SetColumns(x => new WorkflowTask { Status = WorkflowTaskStatuses.Returned, CompletedAt = now })
                .Where(x => x.Id == taskId && x.Status == WorkflowTaskStatuses.Pending)
                .ExecuteCommandAsync();
            await db.Updateable<WorkflowNodeInstance>()
                .SetColumns(x => new WorkflowNodeInstance { Status = "returned", CompletedAt = now })
                .Where(x => x.Id == task.NodeInstanceId)
                .ExecuteCommandAsync();
            await db.Updateable<WorkflowExecution>()
                .SetColumns(x => new WorkflowExecution { State = "returned", CurrentNodeId = null, CompletedAt = now })
                .Where(x => x.Id == currentNode.ExecutionId && x.State == "running")
                .ExecuteCommandAsync();

            var changedRecord = await db.Updateable<WorkflowFormRecord>()
                .SetColumns(x => new WorkflowFormRecord
                {
                    Status = WorkflowFormRecordStatuses.Draft,
                    Revision = record.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == record.Id &&
                            x.Status == WorkflowFormRecordStatuses.Submitted &&
                            x.Revision == record.Revision)
                .ExecuteCommandAsync();
            if (changedRecord != 1) throw new UserFriendlyException("申请状态已变化，请刷新后再操作。");

            var starterNodeId = IdGenerator.New();
            await db.Insertable(new WorkflowNodeInstance
            {
                Id = starterNodeId,
                InstanceId = instance.Id,
                ExecutionId = currentNode.ExecutionId,
                NodeId = "$starterRevision",
                NodeType = "starterRevision",
                NodeName = "修改并重新提交",
                Sequence = currentNode.Sequence + 1,
                Status = "running",
                EnteredAt = now
            }).ExecuteCommandAsync();
            var starterTask = new WorkflowTask
            {
                Id = IdGenerator.New(),
                InstanceId = instance.Id,
                NodeInstanceId = starterNodeId,
                TaskName = "修改并重新提交",
                ApprovalMode = WorkflowNodeApprovalModes.Any,
                Status = WorkflowTaskStatuses.Pending,
                CreatedAt = now
            };
            await db.Insertable(starterTask).ExecuteCommandAsync();
            await db.Insertable(new WorkflowTaskActor
            {
                Id = IdGenerator.New(),
                TaskId = starterTask.Id,
                UserId = instance.StarterId,
                ActorType = WorkflowTaskActorTypes.Starter,
                Sequence = 1,
                Status = "pending"
            }).ExecuteCommandAsync();

            await db.Updateable<WorkflowInstance>()
                .SetColumns(x => new WorkflowInstance { CurrentSummary = "已退回，请修改后重新提交" })
                .Where(x => x.Id == instance.Id && x.Status == WorkflowInstanceStatuses.Running)
                .ExecuteCommandAsync();

            await AppendEventAsync(instance.Id, "task_handled", currentNode.NodeId,
                new JsonObject
                {
                    ["taskId"] = taskId,
                    ["action"] = WorkflowActions.ReturnToStarter,
                    ["comment"] = cleanComment,
                    ["userId"] = userId.ToString()
                }, userId, now);
            await AppendEventAsync(instance.Id, "instance_returned", currentNode.NodeId,
                new JsonObject { ["taskId"] = taskId, ["comment"] = cleanComment }, userId, now);
            await AppendEventAsync(instance.Id, "task_created", "$starterRevision",
                new JsonObject
                {
                    ["taskId"] = starterTask.Id,
                    ["taskType"] = "starterRevision",
                    ["actors"] = new JsonArray(JsonValue.Create(instance.StarterId))
                }, null, now);

            await workItemProjectionWriter.CloseAsync(WorkItemSources.Workflow, taskId.ToString(), now);
            await SyncReturnedFormWorkItemAsync(starterTask, instance);
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<WorkflowStartResult> ResumeDynamicFormAsync(ResumeWorkflowDynamicFormInput input)
    {
        var record = await db.Queryable<WorkflowFormRecord>()
            .Where(x => x.Id == input.RecordId && x.OwnerUserId == input.StarterId)
            .FirstAsync();
        if (record == null || !record.WorkflowInstanceId.HasValue)
            throw new UserFriendlyException("退回申请不存在。");
        if (record.Status != WorkflowFormRecordStatuses.Draft)
            throw new UserFriendlyException("当前申请不在待修改状态。");
        if (record.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("申请已被其他位置修改，请重新加载后提交。");

        var version = await db.Queryable<WorkflowApplicationVersion>()
            .Where(x => x.Id == record.ApplicationVersionId && x.ApplicationId == record.ApplicationId)
            .FirstAsync() ?? throw new UserFriendlyException("流程定义版本不存在。");

        var instance = await db.Queryable<WorkflowInstance>()
            .Where(x => x.Id == record.WorkflowInstanceId.Value && x.StarterId == input.StarterId)
            .FirstAsync() ?? throw new UserFriendlyException("原流程实例不存在。");
        if (instance.Status != WorkflowInstanceStatuses.Running)
            throw new UserFriendlyException("原流程实例已结束，不能重新提交。");
        if (instance.ApplicationId != record.ApplicationId || instance.ApplicationVersionId != record.ApplicationVersionId)
            throw new UserFriendlyException("申请与原流程版本不一致，不能重新提交。");

        var starterTask = await db.Queryable<WorkflowTaskActor, WorkflowTask>((actor, task) => actor.TaskId == task.Id)
            .Where((actor, task) => task.InstanceId == instance.Id &&
                                    task.Status == WorkflowTaskStatuses.Pending &&
                                    actor.UserId == input.StarterId &&
                                    actor.ActorType == WorkflowTaskActorTypes.Starter &&
                                    actor.Status == "pending")
            .Select((actor, task) => new { Actor = actor, Task = task })
            .FirstAsync() ?? throw new UserFriendlyException("没有待重新提交的流程任务。");

        using var sourceData = JsonDocument.Parse(record.Data);
        var validated = dynamicFormValidator.Validate(
            version.DataSchema,
            version.FormSchema,
            version.RuleSchema,
            sourceData.RootElement,
            input.StarterId,
            record.OrganizationId,
            record.DepartmentId);
        var runtime = JsonNode.Parse(version.RuntimeDefinition) as JsonObject
            ?? throw new UserFriendlyException("Workflow Runtime Definition 不是 JSON 对象。");
        using var formDocument = JsonDocument.Parse(validated.DataJson);
        var startContext = new WorkflowBusinessStartContext
        {
            Title = instance.Title,
            OrganizationId = record.OrganizationId,
            DepartmentId = record.DepartmentId,
            Variables = new Dictionary<string, JsonElement>
            {
                ["form"] = formDocument.RootElement.Clone()
            }
        };
        var now = DateTime.UtcNow;

        await unitOfWork.BeginAsync();
        try
        {
            var handled = await db.Updateable<WorkflowTaskActor>()
                .SetColumns(x => new WorkflowTaskActor
                {
                    Status = "handled",
                    Action = WorkflowActions.Resubmit,
                    HandledAt = now
                })
                .Where(x => x.Id == starterTask.Actor.Id && x.Status == "pending")
                .ExecuteCommandAsync();
            if (handled != 1) throw new UserFriendlyException("重新提交任务状态已变化，请刷新后再操作。");
            await db.Updateable<WorkflowTask>()
                .SetColumns(x => new WorkflowTask { Status = WorkflowTaskStatuses.Completed, CompletedAt = now })
                .Where(x => x.Id == starterTask.Task.Id && x.Status == WorkflowTaskStatuses.Pending)
                .ExecuteCommandAsync();
            await db.Updateable<WorkflowNodeInstance>()
                .SetColumns(x => new WorkflowNodeInstance { Status = "completed", CompletedAt = now })
                .Where(x => x.Id == starterTask.Task.NodeInstanceId)
                .ExecuteCommandAsync();
            await workItemProjectionWriter.CloseAsync(WorkItemSources.Workflow, starterTask.Task.Id.ToString(), now);

            var executionId = IdGenerator.New();
            await db.Insertable(new WorkflowExecution
            {
                Id = executionId,
                InstanceId = instance.Id,
                State = "running",
                CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Updateable<WorkflowInstance>()
                .SetColumns(x => new WorkflowInstance
                {
                    Variables = JsonSerializer.Serialize(startContext.Variables, ContractJsonOptions.Value),
                    CurrentSummary = "申请已重新提交"
                })
                .Where(x => x.Id == instance.Id && x.Status == WorkflowInstanceStatuses.Running)
                .ExecuteCommandAsync();

            await AppendEventAsync(instance.Id, "task_handled", "$starterRevision",
                new JsonObject
                {
                    ["taskId"] = starterTask.Task.Id,
                    ["action"] = WorkflowActions.Resubmit,
                    ["userId"] = input.StarterId.ToString()
                }, input.StarterId, now);
            await AppendEventAsync(instance.Id, "task_completed", "$starterRevision",
                new JsonObject { ["taskId"] = starterTask.Task.Id }, input.StarterId, now);
            await AppendEventAsync(instance.Id, "instance_resubmitted", "$starterRevision", null, input.StarterId, now);

            var walk = await WalkAsync(instance.Id, executionId, runtime, startContext, input.StarterId, now);
            var changedRecord = await db.Updateable<WorkflowFormRecord>()
                .SetColumns(x => new WorkflowFormRecord
                {
                    Status = WorkflowFormRecordStatuses.Submitted,
                    Data = validated.DataJson,
                    Revision = input.ExpectedRevision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == record.Id &&
                            x.OwnerUserId == input.StarterId &&
                            x.Status == WorkflowFormRecordStatuses.Draft &&
                            x.WorkflowInstanceId == instance.Id &&
                            x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changedRecord != 1)
                throw new UserFriendlyException("申请已被其他位置修改，请重新加载后提交。");

            await unitOfWork.CommitAsync();
            return new WorkflowStartResult
            {
                InstanceId = instance.Id,
                InstanceNo = instance.InstanceNo,
                ApplicationId = instance.ApplicationId,
                ApplicationVersionId = instance.ApplicationVersionId,
                PendingTaskId = walk.PendingTaskId
            };
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task HandleTaskActionAsync(Guid taskId, Guid userId, string action, string? comment)
    {
        var task = await db.Queryable<WorkflowTask>().Where(x => x.Id == taskId).FirstAsync()
            ?? throw new UserFriendlyException("待办任务不存在。");
        if (task.Status != WorkflowTaskStatuses.Pending)
            throw new UserFriendlyException("待办任务已被处理或已结束。");

        var instance = await db.Queryable<WorkflowInstance>().Where(x => x.Id == task.InstanceId).FirstAsync()
            ?? throw new UserFriendlyException("流程实例不存在。");
        if (instance.Status != WorkflowInstanceStatuses.Running)
            throw new UserFriendlyException("流程实例已结束。");

        var actors = await db.Queryable<WorkflowTaskActor>().Where(x => x.TaskId == taskId).ToListAsync();
        var currentActor = actors.FirstOrDefault(x => x.UserId == userId && x.Status == "pending")
            ?? throw new UserFriendlyException("当前用户无权审批该任务或已处理。");

        var now = DateTime.UtcNow;
        var cleanComment = string.IsNullOrWhiteSpace(comment) ? null : comment.Trim();

        await unitOfWork.BeginAsync();
        try
        {
            await db.Updateable<WorkflowTaskActor>()
                .SetColumns(x => new WorkflowTaskActor
                {
                    Status = "handled",
                    Action = action,
                    Comment = cleanComment,
                    HandledAt = now
                })
                .Where(x => x.Id == currentActor.Id && x.Status == "pending")
                .ExecuteCommandAsync();

            await AppendEventAsync(instance.Id, "task_handled", null,
                new JsonObject
                {
                    ["taskId"] = taskId,
                    ["action"] = action,
                    ["comment"] = cleanComment,
                    ["userId"] = userId.ToString()
                }, userId, now);

            var bizType = instance.BizType;
            var bizId = instance.BizId;
            var lifecycle = bindings.OfType<IWorkflowBusinessLifecycleHandler>()
                .FirstOrDefault(x => x.CanHandle(bizType));

            var currentNodeInstance = await db.Queryable<WorkflowNodeInstance>()
                .Where(x => x.Id == task.NodeInstanceId)
                .FirstAsync() ?? throw new UserFriendlyException("节点实例不存在。");
            var executionId = currentNodeInstance.ExecutionId;

            var lifecycleContext = new WorkflowBusinessLifecycleContext
            {
                InstanceId = instance.Id,
                ApplicationId = instance.ApplicationId,
                ApplicationVersionId = instance.ApplicationVersionId,
                BizType = bizType,
                BizId = bizId,
                Purpose = "approval",
                OperatorUserId = userId,
                Action = action,
                OccurredAt = now
            };

            if (action == WorkflowActions.Reject)
            {
                await db.Updateable<WorkflowTaskActor>()
                    .SetColumns(x => new WorkflowTaskActor { Status = "cancelled" })
                    .Where(x => x.TaskId == taskId && x.Status == "pending")
                    .ExecuteCommandAsync();

                await db.Updateable<WorkflowTask>()
                    .SetColumns(x => new WorkflowTask { Status = WorkflowTaskStatuses.Rejected, CompletedAt = now })
                    .Where(x => x.Id == taskId)
                    .ExecuteCommandAsync();

                await db.Updateable<WorkflowNodeInstance>()
                    .SetColumns(x => new WorkflowNodeInstance { Status = "rejected", CompletedAt = now })
                    .Where(x => x.Id == task.NodeInstanceId)
                    .ExecuteCommandAsync();

                await db.Updateable<WorkflowExecution>()
                    .SetColumns(x => new WorkflowExecution { State = "rejected", CompletedAt = now })
                    .Where(x => x.Id == executionId)
                    .ExecuteCommandAsync();

                await db.Updateable<WorkflowInstance>()
                    .SetColumns(x => new WorkflowInstance
                    {
                        Status = WorkflowInstanceStatuses.Rejected,
                        CompletedAt = now,
                        CurrentSummary = "审批已驳回"
                    })
                    .Where(x => x.Id == instance.Id)
                    .ExecuteCommandAsync();

                await db.Updateable<WorkflowBusinessLink>()
                    .SetColumns(x => new WorkflowBusinessLink { Status = "rejected", CompletedAt = now })
                    .Where(x => x.InstanceId == instance.Id)
                    .ExecuteCommandAsync();

                await AppendEventAsync(instance.Id, "instance_rejected", null,
                    new JsonObject { ["taskId"] = taskId, ["operatorUserId"] = userId.ToString(), ["comment"] = cleanComment },
                    userId, now);
                await workItemProjectionWriter.CloseAsync(WorkItemSources.Workflow, taskId.ToString(), now);

                if (lifecycle != null)
                {
                    await lifecycle.OnCompletedAsync(lifecycleContext);
                }
            }
            else // Approve
            {
                var otherPending = actors.Where(x => x.Id != currentActor.Id && x.Status == "pending").ToList();
                var taskCompleted = task.ApprovalMode != WorkflowNodeApprovalModes.All || otherPending.Count == 0;

                if (taskCompleted)
                {
                    if (otherPending.Count > 0)
                    {
                        await db.Updateable<WorkflowTaskActor>()
                            .SetColumns(x => new WorkflowTaskActor { Status = "cancelled" })
                            .Where(x => x.TaskId == taskId && x.Status == "pending")
                            .ExecuteCommandAsync();
                    }

                    await db.Updateable<WorkflowTask>()
                        .SetColumns(x => new WorkflowTask { Status = WorkflowTaskStatuses.Completed, CompletedAt = now })
                        .Where(x => x.Id == taskId)
                        .ExecuteCommandAsync();
                    await workItemProjectionWriter.CloseAsync(WorkItemSources.Workflow, taskId.ToString(), now);

                    await db.Updateable<WorkflowNodeInstance>()
                        .SetColumns(x => new WorkflowNodeInstance { Status = "completed", CompletedAt = now })
                        .Where(x => x.Id == task.NodeInstanceId)
                        .ExecuteCommandAsync();

                    await AppendEventAsync(instance.Id, "task_completed", null,
                        new JsonObject { ["taskId"] = taskId }, userId, now);

                    var version = await db.Queryable<WorkflowApplicationVersion>()
                        .Where(x => x.Id == instance.ApplicationVersionId)
                        .FirstAsync() ?? throw new UserFriendlyException("流程定义版本不存在。");
                    var runtime = JsonNode.Parse(version.RuntimeDefinition) as JsonObject
                        ?? throw new UserFriendlyException("流程 Runtime 定义解析失败。");

                    var currentNodeId = currentNodeInstance.NodeId;

                    var walk = await ContinueWalkAsync(instance.Id, executionId, runtime, currentNodeId, now);
                    if (walk.Completed)
                    {
                        await db.Updateable<WorkflowBusinessLink>()
                            .SetColumns(x => new WorkflowBusinessLink { Status = "completed", CompletedAt = now })
                            .Where(x => x.InstanceId == instance.Id)
                            .ExecuteCommandAsync();

                        if (lifecycle != null)
                        {
                            await lifecycle.OnCompletedAsync(lifecycleContext);
                        }
                    }
                }
                else
                {
                    await SyncTaskWorkItemAsync(task, instance, otherPending.Select(x => x.UserId));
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

    private async Task<FlowWalkResult> ContinueWalkAsync(
        Guid instanceId,
        Guid executionId,
        JsonObject runtime,
        string currentNodeKey,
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
                IsDefault = x["isDefault"]?.GetValue<bool>() ?? false,
                Priority = x["priority"]?.GetValue<int>() ?? 1
            }).ToList();

        var instance = await db.Queryable<WorkflowInstance>().Where(x => x.Id == instanceId).FirstAsync();
        var context = instance != null ? JsonDocument.Parse(instance.Variables).RootElement : default;

        var lastSeq = await db.Queryable<WorkflowNodeInstance>()
            .Where(x => x.InstanceId == instanceId)
            .MaxAsync(x => (int?)x.Sequence) ?? 0;

        var current = nodes.GetValueOrDefault(currentNodeKey)
            ?? throw new UserFriendlyException($"当前节点不存在：{currentNodeKey}。");

        for (var hop = 0; hop < MaxFlowHops; hop++)
        {
            var outgoing = edges.Where(x => string.Equals(x.Source, current.Key, StringComparison.OrdinalIgnoreCase)).ToList();
            if (outgoing.Count == 0)
                throw new UserFriendlyException($"流程节点 {current.Name} 没有出线，无法继续推进。");

            FlowNode next;
            if (current.Type == "exclusiveGateway")
            {
                var edge = outgoing
                    .Where(x => !x.IsDefault)
                    .OrderBy(x => x.Priority)
                    .FirstOrDefault(x => x.Rule is { Count: > 0 } && WorkflowRuleRuntimeEvaluator.Evaluate(x.Rule, context))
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
                await EnterNodeAsync(instanceId, executionId, next, ++lastSeq, now, close: true);
                await CompleteInstanceAsync(instanceId, executionId, now);
                return new FlowWalkResult(null, Completed: true);
            }

            if (next.Type == "approval")
            {
                var nodeInstanceId = await EnterNodeAsync(instanceId, executionId, next, ++lastSeq, now);
                var taskId = await CreateTaskAsync(instanceId, next, nodeInstanceId, context, now);
                return new FlowWalkResult(taskId, Completed: false);
            }

            if (next.Type == "exclusiveGateway")
            {
                current = next;
                continue;
            }

            throw new UserFriendlyException($"流程节点 {next.Name} 的类型 {next.Type} 暂不支持运行。");
        }

        throw new UserFriendlyException("流程推进超过最大步数，请检查流程定义。");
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
