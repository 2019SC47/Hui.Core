using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.Identifiers;
using Hui.Core.UnitOfWork;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

public sealed class OaCollaborationService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IWorkItemProjectionWriter workItemProjectionWriter) : ITransientDependency
{
    private const string ActiveProjectStatus = "ACTIVE";
    private const string TodoTaskStatus = "TODO";
    private const string DoneTaskStatus = "DONE";
    private const string OwnerRole = "OWNER";
    private const string MemberRole = "MEMBER";

    public async Task<PageResult<OaProjectDto>> GetProjectsAsync(Guid orgId, Guid userId, OaProjectQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var status = input.Status?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var items = await db.Queryable<OaProject, OaProjectMember>((project, member) =>
                new object[] { JoinType.Inner, project.Id == member.ProjectId })
            .Where((project, member) => project.OrgId == orgId && member.UserId == userId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (project, member) =>
                project.Code.Contains(keyword!) || project.Name.Contains(keyword!))
            .WhereIF(!string.IsNullOrWhiteSpace(status), (project, member) => project.Status == status)
            .OrderBy((project, member) => project.CreatedAt, OrderByType.Desc)
            .Select((project, member) => new OaProjectDto
            {
                Id = project.Id,
                Code = project.Code,
                Name = project.Name,
                OwnerUserId = project.OwnerUserId,
                Status = project.Status,
                StartDate = project.StartDate,
                EndDate = project.EndDate,
                Revision = project.Revision,
                CreatedAt = project.CreatedAt
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillProjectMembersAsync(items);
        return new PageResult<OaProjectDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaProjectDto?> GetProjectAsync(Guid orgId, Guid userId, Guid id)
    {
        var item = await db.Queryable<OaProject, OaProjectMember>((project, member) =>
                new object[] { JoinType.Inner, project.Id == member.ProjectId })
            .Where((project, member) => project.Id == id && project.OrgId == orgId && member.UserId == userId)
            .Select((project, member) => new OaProjectDto
            {
                Id = project.Id,
                Code = project.Code,
                Name = project.Name,
                OwnerUserId = project.OwnerUserId,
                Status = project.Status,
                StartDate = project.StartDate,
                EndDate = project.EndDate,
                Revision = project.Revision,
                CreatedAt = project.CreatedAt
            })
            .FirstAsync();
        if (item == null) return null;
        await FillProjectMembersAsync([item]);
        return item;
    }

    public async Task<Guid> CreateProjectAsync(Guid orgId, Guid userId, CreateOaProjectInput input)
    {
        var code = input.Code.Trim();
        var name = input.Name.Trim();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(name))
            throw new UserFriendlyException("项目编码和名称不能为空。");
        if (input.StartDate.HasValue && input.EndDate.HasValue && input.EndDate.Value.Date < input.StartDate.Value.Date)
            throw new UserFriendlyException("项目结束日期不能早于开始日期。");
        if (await db.Queryable<OaProject>().AnyAsync(x => x.OrgId == orgId && x.Code == code))
            throw new UserFriendlyException("当前组织已存在相同项目编码。");

        var memberUserIds = input.MemberUserIds.Append(userId).Distinct().ToList();
        await EnsureOrgUsersAsync(orgId, memberUserIds);

        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        var members = memberUserIds.Select(memberUserId => new OaProjectMember
        {
            Id = IdGenerator.New(),
            ProjectId = id,
            UserId = memberUserId,
            Role = memberUserId == userId ? OwnerRole : MemberRole,
            CreatedAt = now
        }).ToList();

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new OaProject
            {
                Id = id,
                OrgId = orgId,
                Code = code,
                Name = name,
                OwnerUserId = userId,
                Status = ActiveProjectStatus,
                StartDate = input.StartDate?.Date,
                EndDate = input.EndDate?.Date,
                CreatedBy = userId,
                CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Insertable(members).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task UpdateProjectMembersAsync(Guid orgId, Guid userId, Guid id, UpdateOaProjectMembersInput input)
    {
        var project = await db.Queryable<OaProject>()
            .Where(x => x.Id == id && x.OrgId == orgId)
            .FirstAsync();
        if (project == null) throw new UserFriendlyException("项目不存在。");
        if (project.OwnerUserId != userId) throw new UserFriendlyException("只有项目负责人可以维护成员。");
        if (project.Status != ActiveProjectStatus) throw new UserFriendlyException("当前项目状态不能维护成员。");

        var memberUserIds = input.MemberUserIds.Append(userId).Distinct().ToList();
        await EnsureOrgUsersAsync(orgId, memberUserIds);
        var now = DateTime.UtcNow;

        await unitOfWork.BeginAsync();
        try
        {
            var changed = await db.Updateable<OaProject>()
                .SetColumns(x => new OaProject { Revision = x.Revision + 1, UpdatedAt = now })
                .Where(x => x.Id == id && x.OrgId == orgId && x.OwnerUserId == userId &&
                    x.Status == ActiveProjectStatus && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("项目成员已被其他人修改，请刷新后重试。");

            if (await db.Queryable<OaTask>().AnyAsync(x => x.ProjectId == id && x.OrgId == orgId &&
                    x.Status != DoneTaskStatus && x.AssigneeUserId.HasValue && !memberUserIds.Contains(x.AssigneeUserId.Value)))
                throw new UserFriendlyException("待移除成员仍有未完成任务，请先调整任务负责人。");

            await db.Deleteable<OaProjectMember>()
                .Where(x => x.ProjectId == id && x.UserId != userId)
                .ExecuteCommandAsync();
            var newMembers = memberUserIds.Where(x => x != userId).Select(memberUserId => new OaProjectMember
            {
                Id = IdGenerator.New(),
                ProjectId = id,
                UserId = memberUserId,
                Role = MemberRole,
                CreatedAt = now
            }).ToList();
            if (newMembers.Count > 0) await db.Insertable(newMembers).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<OaTaskDto>> GetTasksAsync(Guid orgId, Guid userId, Guid projectId, OaTaskQuery input)
    {
        await GetProjectForMemberAsync(orgId, userId, projectId);
        var status = input.Status?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var items = await db.Queryable<OaTask>()
            .Where(x => x.OrgId == orgId && x.ProjectId == projectId)
            .WhereIF(!string.IsNullOrWhiteSpace(status), x => x.Status == status)
            .WhereIF(input.AssigneeUserId.HasValue, x => x.AssigneeUserId == input.AssigneeUserId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new OaTaskDto
            {
                Id = x.Id,
                ProjectId = x.ProjectId,
                ParentId = x.ParentId,
                Title = x.Title,
                Description = x.Description,
                AssigneeUserId = x.AssigneeUserId,
                DueAt = x.DueAt,
                Status = x.Status,
                Revision = x.Revision,
                CreatedBy = x.CreatedBy,
                CreatedAt = x.CreatedAt,
                CompletedBy = x.CompletedBy,
                CompletedAt = x.CompletedAt
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<OaTaskDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> CreateTaskAsync(Guid orgId, Guid userId, Guid projectId, CreateOaTaskInput input)
    {
        var project = await GetProjectForMemberAsync(orgId, userId, projectId);
        if (project.Status != ActiveProjectStatus) throw new UserFriendlyException("当前项目状态不能新增任务。");
        var title = input.Title.Trim();
        if (string.IsNullOrWhiteSpace(title)) throw new UserFriendlyException("任务标题不能为空。");

        var memberUserIds = await GetProjectMemberUserIdsAsync(projectId);
        ValidateAssignee(input.AssigneeUserId, memberUserIds);
        if (input.ParentId.HasValue && !await db.Queryable<OaTask>()
                .AnyAsync(x => x.Id == input.ParentId.Value && x.OrgId == orgId && x.ProjectId == projectId))
            throw new UserFriendlyException("父任务不存在或不属于当前项目。");

        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        var task = new OaTask
        {
            Id = id,
            OrgId = orgId,
            ProjectId = projectId,
            ParentId = input.ParentId,
            Title = title,
            Description = Normalize(input.Description),
            AssigneeUserId = input.AssigneeUserId,
            DueAt = input.DueAt,
            Status = TodoTaskStatus,
            CreatedBy = userId,
            CreatedAt = now
        };
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(task).ExecuteCommandAsync();
            await SyncTaskWorkItemAsync(task, project);
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task UpdateTaskAsync(Guid orgId, Guid userId, Guid projectId, Guid id, UpdateOaTaskInput input)
    {
        var project = await GetProjectForMemberAsync(orgId, userId, projectId);
        if (project.Status != ActiveProjectStatus) throw new UserFriendlyException("当前项目状态不能修改任务。");
        var task = await db.Queryable<OaTask>()
            .Where(x => x.Id == id && x.OrgId == orgId && x.ProjectId == projectId)
            .FirstAsync();
        if (task == null) throw new UserFriendlyException("任务不存在。");
        if (task.Status == DoneTaskStatus) throw new UserFriendlyException("已完成任务不能修改。");

        var title = input.Title.Trim();
        if (string.IsNullOrWhiteSpace(title)) throw new UserFriendlyException("任务标题不能为空。");
        var memberUserIds = await GetProjectMemberUserIdsAsync(projectId);
        ValidateAssignee(input.AssigneeUserId, memberUserIds);
        if (input.ParentId == id) throw new UserFriendlyException("任务不能把自己设为父任务。");
        if (input.ParentId.HasValue)
        {
            var taskTree = await db.Queryable<OaTask>()
                .Where(x => x.OrgId == orgId && x.ProjectId == projectId)
                .Select(x => new OaTaskParentRow { Id = x.Id, ParentId = x.ParentId })
                .ToListAsync();
            if (!taskTree.Any(x => x.Id == input.ParentId.Value))
                throw new UserFriendlyException("父任务不存在或不属于当前项目。");
            if (CreatesParentCycle(id, input.ParentId.Value, taskTree))
                throw new UserFriendlyException("父任务设置会形成循环关系。");
        }

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            var changed = await db.Updateable<OaTask>()
                .SetColumns(x => new OaTask
                {
                    ParentId = input.ParentId,
                    Title = title,
                    Description = Normalize(input.Description),
                    AssigneeUserId = input.AssigneeUserId,
                    DueAt = input.DueAt,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.OrgId == orgId && x.ProjectId == projectId &&
                    x.Status == TodoTaskStatus && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("任务已被其他人修改，请刷新后重试。");

            task.ParentId = input.ParentId;
            task.Title = title;
            task.Description = Normalize(input.Description);
            task.AssigneeUserId = input.AssigneeUserId;
            task.DueAt = input.DueAt;
            task.Revision = input.ExpectedRevision + 1;
            task.UpdatedAt = now;
            await SyncTaskWorkItemAsync(task, project);
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task CompleteTaskAsync(Guid orgId, Guid userId, Guid projectId, Guid id, CompleteOaTaskInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("完成命令ID不能为空。");
        await GetProjectForMemberAsync(orgId, userId, projectId);
        var task = await db.Queryable<OaTask>()
            .Where(x => x.Id == id && x.OrgId == orgId && x.ProjectId == projectId)
            .FirstAsync();
        if (task == null) throw new UserFriendlyException("任务不存在。");
        if (task.Status == DoneTaskStatus)
        {
            if (task.CompleteCommandId == input.CommandId)
            {
                await workItemProjectionWriter.CloseAsync(WorkItemSources.OaTask, id.ToString(), task.CompletedAt);
                return;
            }
            throw new UserFriendlyException("任务已经完成。");
        }

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            var changed = await db.Updateable<OaTask>()
                .SetColumns(x => new OaTask
                {
                    Status = DoneTaskStatus,
                    Revision = x.Revision + 1,
                    CompleteCommandId = input.CommandId,
                    CompletedBy = userId,
                    CompletedAt = now,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.OrgId == orgId && x.ProjectId == projectId &&
                    x.Status == TodoTaskStatus && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed > 0)
            {
                await workItemProjectionWriter.CloseAsync(WorkItemSources.OaTask, id.ToString(), now);
                await unitOfWork.CommitAsync();
                return;
            }

            var current = await db.Queryable<OaTask>()
                .Where(x => x.Id == id && x.OrgId == orgId && x.ProjectId == projectId)
                .FirstAsync();
            if (current?.Status == DoneTaskStatus && current.CompleteCommandId == input.CommandId)
            {
                await workItemProjectionWriter.CloseAsync(WorkItemSources.OaTask, id.ToString(), current.CompletedAt);
                await unitOfWork.CommitAsync();
                return;
            }
            throw new UserFriendlyException("任务已被其他人修改，请刷新后重试。");
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private Task SyncTaskWorkItemAsync(OaTask task, OaProject project)
    {
        if (!task.AssigneeUserId.HasValue || task.Status != TodoTaskStatus || project.Status != ActiveProjectStatus)
            return workItemProjectionWriter.CloseAsync(WorkItemSources.OaTask, task.Id.ToString());

        return workItemProjectionWriter.UpsertAsync(new WorkItemProjectionInput
        {
            Source = WorkItemSources.OaTask,
            SourceItemId = task.Id.ToString(),
            OrgId = task.OrgId,
            BusinessSystemCode = "oa",
            BizType = "oa.project.task",
            BizId = task.Id.ToString(),
            ContextType = "oa.project",
            ContextId = project.Id.ToString(),
            ContextCode = project.Code,
            ContextName = project.Name,
            Kind = WorkItemKinds.Task,
            Title = task.Title,
            Summary = task.Description,
            ActionLabel = "待完成",
            Actions =
            [
                new WorkItemActionDto
                {
                    Code = WorkItemActionCodes.OaTaskComplete,
                    Label = "完成任务",
                    Behavior = WorkItemActionBehaviors.Command,
                    IsPrimary = true
                }
            ],
            Priority = TaskPriority(task.DueAt),
            SourceRevision = task.Revision,
            DueAt = task.DueAt,
            CreatedAt = task.CreatedAt,
            Assignments =
            [
                new WorkItemAssignmentInput
                {
                    AssigneeType = WorkItemAssigneeTypes.User,
                    AssigneeId = task.AssigneeUserId.Value,
                    OrgId = task.OrgId,
                    HandleMode = WorkItemHandleModes.Dedicated
                }
            ]
        });
    }

    private static string TaskPriority(DateTime? dueAt)
    {
        var now = DateTime.UtcNow;
        if (!dueAt.HasValue) return "normal";
        if (dueAt.Value < now) return "urgent";
        return dueAt.Value <= now.AddDays(3) ? "high" : "normal";
    }

    private async Task<OaProject> GetProjectForMemberAsync(Guid orgId, Guid userId, Guid projectId)
    {
        var project = await db.Queryable<OaProject, OaProjectMember>((row, member) =>
                new object[] { JoinType.Inner, row.Id == member.ProjectId })
            .Where((row, member) => row.Id == projectId && row.OrgId == orgId && member.UserId == userId)
            .Select((row, member) => row)
            .FirstAsync();
        return project ?? throw new UserFriendlyException("项目不存在或你不是项目成员。");
    }

    private async Task<List<Guid>> GetProjectMemberUserIdsAsync(Guid projectId) =>
        await db.Queryable<OaProjectMember>().Where(x => x.ProjectId == projectId).Select(x => x.UserId).ToListAsync();

    private async Task EnsureOrgUsersAsync(Guid orgId, List<Guid> userIds)
    {
        var validUserIds = await db.Queryable<SEmployee>()
            .Where(x => x.OrgId == orgId && x.State == 1 && userIds.Contains(x.UserId))
            .Select(x => x.UserId)
            .ToListAsync();
        if (validUserIds.Distinct().Count() != userIds.Count)
            throw new UserFriendlyException("项目成员必须是当前组织的有效员工。");
    }

    private async Task FillProjectMembersAsync(List<OaProjectDto> projects)
    {
        if (projects.Count == 0) return;
        var projectIds = projects.Select(x => x.Id).ToList();
        var members = await db.Queryable<OaProjectMember>()
            .Where(x => projectIds.Contains(x.ProjectId))
            .OrderBy(x => x.Role == OwnerRole, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt)
            .ToListAsync();
        var groups = members.GroupBy(x => x.ProjectId).ToDictionary(x => x.Key,
            x => x.Select(member => new OaProjectMemberDto { UserId = member.UserId, Role = member.Role }).ToList());
        foreach (var project in projects) project.Members = groups.GetValueOrDefault(project.Id) ?? [];
    }

    private static void ValidateAssignee(Guid? assigneeUserId, List<Guid> memberUserIds)
    {
        if (assigneeUserId.HasValue && !memberUserIds.Contains(assigneeUserId.Value))
            throw new UserFriendlyException("任务负责人必须是项目成员。");
    }

    private static bool CreatesParentCycle(Guid taskId, Guid parentId, List<OaTaskParentRow> rows)
    {
        var parentMap = rows.ToDictionary(x => x.Id, x => x.ParentId);
        var currentId = parentId;
        var visited = new HashSet<Guid>();
        while (visited.Add(currentId))
        {
            if (currentId == taskId) return true;
            if (!parentMap.TryGetValue(currentId, out var next) || !next.HasValue) return false;
            currentId = next.Value;
        }
        return true;
    }

    private static string? Normalize(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private sealed class OaTaskParentRow
    {
        public Guid Id { get; set; }
        public Guid? ParentId { get; set; }
    }

}
