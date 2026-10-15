using System.Text.Json;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.Workflow.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow;

public sealed class WorkItemService(ISqlSugarClient db) : ITransientDependency
{
    private static readonly JsonSerializerOptions ProjectionJsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public async Task<PageResult<WorkItemDto>> GetPendingAsync(Guid userId, Guid? orgId, WorkItemQuery input)
    {
        var roleCodes = await GetRoleCodesAsync(userId);
        var fixedRoleCodes = await GetFixedRoleCodesAsync(userId);
        var isAdministrator = fixedRoleCodes.Contains("ADMINISTRATOR");
        List<string> permissionCodes = isAdministrator ? [] : await GetPermissionCodesAsync(userId);
        var query = BuildVisibleQuery(userId, orgId, roleCodes, fixedRoleCodes, permissionCodes, isAdministrator, input);
        RefAsync<int> total = 0;
        var now = DateTime.UtcNow;
        var rows = await query
            .OrderBy(x => x.DueAt.HasValue && x.DueAt.Value < now, OrderByType.Desc)
            .OrderBy(x => x.PriorityWeight)
            .OrderBy(x => x.DueAt, OrderByType.Asc)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .OrderBy(x => x.Id, OrderByType.Desc)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);

        var workItemIds = rows.Select(x => x.Id).ToList();
        var assignments = workItemIds.Count == 0
            ? []
            : await db.Queryable<WorkItemAssignment>()
                .Where(x => workItemIds.Contains(x.WorkItemId))
                .ToListAsync();

        var assignmentLookup = assignments.ToLookup(x => x.WorkItemId);
        var items = rows.Select(row =>
        {
            var assignment = assignmentLookup[row.Id]
                .Where(x => AssignmentOrgMatches(x, orgId))
                .OrderBy(x => x.AssigneeType == WorkItemAssigneeTypes.User ? 0 : 1)
                .FirstOrDefault(x =>
                    x.AssigneeType == WorkItemAssigneeTypes.User && x.AssigneeId == userId ||
                    x.AssigneeType == WorkItemAssigneeTypes.Role && x.AssigneeCode != null && roleCodes.Contains(x.AssigneeCode) ||
                    x.AssigneeType == WorkItemAssigneeTypes.FixedRole && x.AssigneeCode != null && fixedRoleCodes.Contains(x.AssigneeCode));
            var hasSourcePermission = isAdministrator || string.IsNullOrWhiteSpace(row.RequiredPermissionCode) ||
                permissionCodes.Contains(row.RequiredPermissionCode);
            var canUseSource = hasSourcePermission && (!row.ClaimedBy.HasValue || assignment != null);
            var hasClaimableAssignment = assignmentLookup[row.Id].Any(x =>
                x.HandleMode == WorkItemHandleModes.Claimable && AssignmentOrgMatches(x, orgId) &&
                AssignmentMatchesUser(x, userId, roleCodes, fixedRoleCodes));
            return ToDto(row, assignment, now, userId, canUseSource, hasClaimableAssignment, permissionCodes, isAdministrator);
        }).ToList();

        return new PageResult<WorkItemDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<WorkItemSummaryDto> GetSummaryAsync(Guid userId, Guid? orgId, WorkItemQuery input)
    {
        var roleCodes = await GetRoleCodesAsync(userId);
        var fixedRoleCodes = await GetFixedRoleCodesAsync(userId);
        var isAdministrator = fixedRoleCodes.Contains("ADMINISTRATOR");
        List<string> permissionCodes = isAdministrator ? [] : await GetPermissionCodesAsync(userId);
        var now = DateTime.UtcNow;
        var kindRows = await BuildVisibleQuery(userId, orgId, roleCodes, fixedRoleCodes, permissionCodes, isAdministrator, input)
            .GroupBy(x => x.Kind)
            .Select(x => new WorkItemKindCountDto
            {
                Kind = x.Kind,
                Count = SqlFunc.AggregateCount(x.Id)
            })
            .ToListAsync();
        var overdueCount = await BuildVisibleQuery(userId, orgId, roleCodes, fixedRoleCodes, permissionCodes, isAdministrator, input)
            .Where(x => x.DueAt.HasValue && x.DueAt.Value < now)
            .CountAsync();

        return new WorkItemSummaryDto
        {
            TotalCount = kindRows.Sum(x => x.Count),
            OverdueCount = overdueCount,
            Kinds = kindRows.OrderBy(x => x.Kind).ToList()
        };
    }

    public async Task<WorkItemClaimStateDto> ClaimAsync(Guid userId, Guid? orgId, Guid id)
    {
        var item = await GetOpenItemAsync(id, orgId);
        if (item.ClaimedBy == userId) return ToClaimState(item, userId);
        if (item.ClaimedBy.HasValue) throw new UserFriendlyException("该待办已被其他人领取。");

        var roleCodes = await GetRoleCodesAsync(userId);
        var fixedRoleCodes = await GetFixedRoleCodesAsync(userId);
        var isAdministrator = fixedRoleCodes.Contains("ADMINISTRATOR");
        List<string> permissionCodes = isAdministrator ? [] : await GetPermissionCodesAsync(userId);
        if (!isAdministrator && !string.IsNullOrWhiteSpace(item.RequiredPermissionCode))
        {
            if (!permissionCodes.Contains(item.RequiredPermissionCode))
                throw new UserFriendlyException("当前用户没有该待办来源业务的处理权限。");
        }

        var assignments = await db.Queryable<WorkItemAssignment>()
            .Where(x => x.WorkItemId == id && x.HandleMode == WorkItemHandleModes.Claimable)
            .ToListAsync();
        if (!assignments.Any(x => AssignmentOrgMatches(x, orgId) && AssignmentMatchesUser(x, userId, roleCodes, fixedRoleCodes)))
            throw new UserFriendlyException("当前用户不在该待办的可领取范围内。");

        var sourceActions = string.IsNullOrWhiteSpace(item.Actions)
            ? []
            : JsonSerializer.Deserialize<List<WorkItemActionDto>>(item.Actions, ProjectionJsonOptions) ?? [];
        var claimActionError = GetClaimActionError(ApplyActionPermissions(sourceActions, permissionCodes, isAdministrator));
        if (claimActionError != null) throw new UserFriendlyException(claimActionError);

        var now = DateTime.UtcNow;
        var changed = await db.Updateable<WorkItemIndex>()
            .SetColumns(x => new WorkItemIndex { ClaimedBy = userId, ClaimedAt = now, UpdatedAt = now })
            .Where(x => x.Id == id && x.Status == WorkItemStatuses.Open && !x.ClaimedBy.HasValue)
            .ExecuteCommandAsync();
        if (changed > 0)
        {
            item.ClaimedBy = userId;
            item.ClaimedAt = now;
            return ToClaimState(item, userId);
        }

        var current = await db.Queryable<WorkItemIndex>().Where(x => x.Id == id).FirstAsync();
        if (current?.Status == WorkItemStatuses.Open && current.ClaimedBy == userId)
            return ToClaimState(current, userId);
        throw new UserFriendlyException("该待办已被其他人领取或已失效。");
    }

    public async Task<WorkItemClaimStateDto> ReleaseAsync(Guid userId, Guid? orgId, Guid id)
    {
        var item = await GetOpenItemAsync(id, orgId);
        if (!item.ClaimedBy.HasValue) return ToClaimState(item, userId);
        if (item.ClaimedBy != userId) throw new UserFriendlyException("该待办不是由当前用户领取，不能释放。");

        var now = DateTime.UtcNow;
        var release = new WorkItemIndex { Id = id, ClaimedBy = null, ClaimedAt = null, UpdatedAt = now };
        var changed = await db.Updateable(release)
            .UpdateColumns(x => new { x.ClaimedBy, x.ClaimedAt, x.UpdatedAt })
            .Where(x => x.Id == id && x.Status == WorkItemStatuses.Open && x.ClaimedBy == userId)
            .ExecuteCommandAsync();
        if (changed == 0)
        {
            var current = await db.Queryable<WorkItemIndex>().Where(x => x.Id == id).FirstAsync();
            if (current?.Status == WorkItemStatuses.Open && !current.ClaimedBy.HasValue)
                return ToClaimState(current, userId);
            throw new UserFriendlyException("该待办领取状态已变化，请刷新后重试。");
        }

        item.ClaimedBy = null;
        item.ClaimedAt = null;
        return ToClaimState(item, userId);
    }

    private ISugarQueryable<WorkItemIndex> BuildVisibleQuery(
        Guid userId,
        Guid? orgId,
        List<string> roleCodes,
        List<string> fixedRoleCodes,
        List<string> permissionCodes,
        bool isAdministrator,
        WorkItemQuery input)
    {
        var source = Normalize(input.Source);
        var kind = Normalize(input.Kind);
        var businessSystemCode = Normalize(input.BusinessSystemCode);
        var claimState = Normalize(input.ClaimState)?.ToLowerInvariant();
        var keyword = Normalize(input.Keyword);
        var query = db.Queryable<WorkItemIndex>()
            .Where(x => x.Status == WorkItemStatuses.Open)
            .WhereIF(orgId.HasValue, x => !x.OrgId.HasValue || x.OrgId == orgId.Value)
            .WhereIF(!orgId.HasValue, x => !x.OrgId.HasValue)
            .WhereIF(source != null, x => x.Source == source)
            .WhereIF(kind != null, x => x.Kind == kind)
            .WhereIF(businessSystemCode != null, x => x.BusinessSystemCode == businessSystemCode)
            .WhereIF(claimState == WorkItemClaimStates.Unclaimed, x => !x.ClaimedBy.HasValue &&
                SqlFunc.Subqueryable<WorkItemAssignment>()
                    .Where(assignment => assignment.WorkItemId == x.Id && assignment.HandleMode == WorkItemHandleModes.Claimable)
                    .Any())
            .WhereIF(claimState == WorkItemClaimStates.Mine, x => x.ClaimedBy == userId)
            .WhereIF(!isAdministrator, x => x.ClaimedBy == userId || x.RequiredPermissionCode == null || permissionCodes.Contains(x.RequiredPermissionCode))
            .WhereIF(keyword != null, x =>
                x.Title.Contains(keyword!) ||
                x.BizId.Contains(keyword!) ||
                x.ContextCode != null && x.ContextCode.Contains(keyword!) ||
                x.ContextName != null && x.ContextName.Contains(keyword!) ||
                x.Summary != null && x.Summary.Contains(keyword!));

        if (roleCodes.Count == 0 && fixedRoleCodes.Count == 0)
        {
            return ApplyAssignmentFilter(query, userId, orgId, roleCodes, fixedRoleCodes, false, false);
        }

        return ApplyAssignmentFilter(query, userId, orgId, roleCodes, fixedRoleCodes,
            roleCodes.Count > 0, fixedRoleCodes.Count > 0);
    }

    private static ISugarQueryable<WorkItemIndex> ApplyAssignmentFilter(
        ISugarQueryable<WorkItemIndex> query,
        Guid userId,
        Guid? orgId,
        List<string> roleCodes,
        List<string> fixedRoleCodes,
        bool includeRoles,
        bool includeFixedRoles)
    {
        if (orgId.HasValue)
        {
            var currentOrgId = orgId.Value;
            return query.Where(item => SqlFunc.Subqueryable<WorkItemAssignment>()
                .Where(assignment => !item.ClaimedBy.HasValue && assignment.WorkItemId == item.Id)
                .Where(assignment => assignment.OrgId == null || assignment.OrgId == currentOrgId)
                .Where(assignment =>
                    (assignment.AssigneeType == WorkItemAssigneeTypes.User && assignment.AssigneeId == userId ||
                     includeRoles && assignment.AssigneeType == WorkItemAssigneeTypes.Role && roleCodes.Contains(assignment.AssigneeCode!) ||
                     includeFixedRoles && assignment.AssigneeType == WorkItemAssigneeTypes.FixedRole && fixedRoleCodes.Contains(assignment.AssigneeCode!)))
                .Any() || item.ClaimedBy == userId);
        }

        return query.Where(item => SqlFunc.Subqueryable<WorkItemAssignment>()
            .Where(assignment => !item.ClaimedBy.HasValue && assignment.WorkItemId == item.Id && !assignment.OrgId.HasValue &&
                (assignment.AssigneeType == WorkItemAssigneeTypes.User && assignment.AssigneeId == userId ||
                 includeRoles && assignment.AssigneeType == WorkItemAssigneeTypes.Role && roleCodes.Contains(assignment.AssigneeCode!) ||
                 includeFixedRoles && assignment.AssigneeType == WorkItemAssigneeTypes.FixedRole && fixedRoleCodes.Contains(assignment.AssigneeCode!)))
            .Any() || item.ClaimedBy == userId);
    }

    private async Task<List<string>> GetRoleCodesAsync(Guid userId) =>
        await db.Queryable<SUserRole, SRole>((userRole, role) => userRole.RoleId == role.Id)
            .Where((userRole, role) => userRole.UserId == userId && role.Enabled)
            .Select((userRole, role) => role.Code)
            .Distinct()
            .ToListAsync();

    private async Task<List<string>> GetFixedRoleCodesAsync(Guid userId) =>
        await db.Queryable<SUserRole, SRole, SRoleFixed, SFixedRole>((userRole, role, roleFixed, fixedRole) =>
                userRole.RoleId == role.Id && role.Id == roleFixed.RoleId && roleFixed.FixedRoleId == fixedRole.Id)
            .Where((userRole, role, roleFixed, fixedRole) => userRole.UserId == userId && role.Enabled)
            .Select((userRole, role, roleFixed, fixedRole) => fixedRole.Code)
            .Distinct()
            .ToListAsync();

    private async Task<List<string>> GetPermissionCodesAsync(Guid userId) =>
        await db.Queryable<SUserRole, SRole, SRolePerm>((userRole, role, permission) =>
                userRole.RoleId == role.Id && role.Id == permission.RoleId)
            .Where((userRole, role, permission) => userRole.UserId == userId && role.Enabled)
            .Select((userRole, role, permission) => permission.PermCode)
            .Distinct()
            .ToListAsync();

    private static WorkItemDto ToDto(
        WorkItemIndex row,
        WorkItemAssignment? assignment,
        DateTime now,
        Guid userId,
        bool canUseSource,
        bool hasClaimableAssignment,
        IReadOnlyCollection<string> permissionCodes,
        bool isAdministrator)
    {
        var sourceActions = string.IsNullOrWhiteSpace(row.Actions)
            ? []
            : JsonSerializer.Deserialize<List<WorkItemActionDto>>(row.Actions, ProjectionJsonOptions) ?? [];
        sourceActions = ApplyActionPermissions(sourceActions, permissionCodes, isAdministrator);
        var isClaimed = row.ClaimedBy.HasValue;
        var claimedByMe = row.ClaimedBy == userId;
        var claimable = isClaimed || hasClaimableAssignment;
        var claimDisabledReason = !canUseSource
            ? "当前用户没有该待办来源业务的处理权限。"
            : !hasClaimableAssignment
                ? "当前用户不在该待办的可领取范围内。"
                : GetClaimActionError(sourceActions);
        return new WorkItemDto
        {
            Id = row.Id,
            Source = row.Source,
            SourceItemId = row.SourceItemId,
            Kind = row.Kind,
            BusinessSystemCode = row.BusinessSystemCode,
            RequiredPermissionCode = row.RequiredPermissionCode,
            BizType = row.BizType,
            BizId = row.BizId,
            ContextType = row.ContextType,
            ContextId = row.ContextId,
            ContextCode = row.ContextCode,
            ContextName = row.ContextName,
            Title = row.Title,
            Summary = row.Summary,
            ActionLabel = row.ActionLabel,
            Actions = BuildActions(sourceActions, claimable, isClaimed, claimedByMe, canUseSource, claimDisabledReason),
            Priority = row.Priority,
            Revision = row.SourceRevision,
            AssignmentType = assignment?.AssigneeType,
            HandleMode = claimable ? WorkItemHandleModes.Claimable : assignment?.HandleMode,
            IsClaimed = isClaimed,
            ClaimedByMe = claimedByMe,
            CanClaim = claimable && !isClaimed && claimDisabledReason == null,
            CanRelease = claimable && claimedByMe,
            ClaimedAt = row.ClaimedAt,
            DueAt = row.DueAt,
            CreatedAt = row.CreatedAt,
            IsOverdue = row.DueAt.HasValue && row.DueAt.Value < now
        };
    }

    private async Task<WorkItemIndex> GetOpenItemAsync(Guid id, Guid? orgId)
    {
        var item = await db.Queryable<WorkItemIndex>()
            .Where(x => x.Id == id && x.Status == WorkItemStatuses.Open)
            .FirstAsync() ?? throw new UserFriendlyException("待办不存在或已结束。");
        if (item.OrgId.HasValue && (!orgId.HasValue || item.OrgId != orgId.Value))
            throw new UserFriendlyException("待办不属于当前组织。");
        return item;
    }

    private static bool AssignmentMatchesUser(
        WorkItemAssignment assignment,
        Guid userId,
        IReadOnlyCollection<string> roleCodes,
        IReadOnlyCollection<string> fixedRoleCodes) =>
        assignment.AssigneeType == WorkItemAssigneeTypes.User && assignment.AssigneeId == userId ||
        assignment.AssigneeType == WorkItemAssigneeTypes.Role && assignment.AssigneeCode != null && roleCodes.Contains(assignment.AssigneeCode) ||
        assignment.AssigneeType == WorkItemAssigneeTypes.FixedRole && assignment.AssigneeCode != null && fixedRoleCodes.Contains(assignment.AssigneeCode);

    private static List<WorkItemActionDto> BuildActions(
        List<WorkItemActionDto> sourceActions,
        bool claimable,
        bool isClaimed,
        bool claimedByMe,
        bool canUseSource,
        string? claimDisabledReason)
    {
        if (!claimable) return canUseSource ? sourceActions : DisableActions(sourceActions, false, "当前用户没有该待办的处理权限。");
        if (!isClaimed)
        {
            var claimAction = new WorkItemActionDto
            {
                Code = WorkItemActionCodes.Claim,
                Label = "领取",
                Behavior = WorkItemActionBehaviors.Command,
                IsPrimary = true,
                Eligible = claimDisabledReason == null,
                Enabled = claimDisabledReason == null,
                DisabledReason = claimDisabledReason
            };
            return [claimAction, .. DisableActions(sourceActions, true, "请先领取待办。")];
        }
        if (!claimedByMe) return [];
        var actions = canUseSource
            ? sourceActions.Select(action => new WorkItemActionDto
            {
                Code = action.Code,
                Label = action.Label,
                Behavior = action.Behavior,
                IsPrimary = action.IsPrimary,
                RequiredPermissionCode = action.RequiredPermissionCode,
                Eligible = action.Eligible,
                Enabled = action.Enabled,
                RequiresClaim = true,
                DisabledReason = action.DisabledReason
            }).ToList()
            : DisableActions(sourceActions, true, "当前处理资格或来源业务权限已失效。");
        return actions
            .Concat(
            [
                new WorkItemActionDto
                {
                    Code = WorkItemActionCodes.Release,
                    Label = "释放",
                    Behavior = WorkItemActionBehaviors.Command,
                    IsPrimary = actions.All(action => !action.Enabled)
                }
            ])
            .ToList();
    }

    private static string? GetClaimActionError(IReadOnlyCollection<WorkItemActionDto> actions)
    {
        if (actions.Count == 0) return "该待办没有可执行的来源业务动作，不能领取。";
        if (!actions.Any(x => x.Eligible)) return "当前用户没有领取后业务动作所需的权限。";
        return null;
    }

    private static List<WorkItemActionDto> DisableActions(
        IEnumerable<WorkItemActionDto> actions,
        bool requiresClaim,
        string reason) =>
        actions.Select(action => new WorkItemActionDto
        {
            Code = action.Code,
            Label = action.Label,
            Behavior = action.Behavior,
            IsPrimary = action.IsPrimary,
            RequiredPermissionCode = action.RequiredPermissionCode,
            Eligible = action.Eligible,
            Enabled = false,
            RequiresClaim = requiresClaim,
            DisabledReason = action.Eligible ? reason : action.DisabledReason
        }).ToList();

    private static List<WorkItemActionDto> ApplyActionPermissions(
        IEnumerable<WorkItemActionDto> actions,
        IReadOnlyCollection<string> permissionCodes,
        bool isAdministrator) =>
        actions.Select(action =>
        {
            var eligible = action.Eligible && (isAdministrator || string.IsNullOrWhiteSpace(action.RequiredPermissionCode) ||
                permissionCodes.Contains(action.RequiredPermissionCode));
            return new WorkItemActionDto
            {
                Code = action.Code,
                Label = action.Label,
                Behavior = action.Behavior,
                IsPrimary = action.IsPrimary,
                RequiredPermissionCode = action.RequiredPermissionCode,
                Eligible = eligible,
                Enabled = action.Enabled && eligible,
                RequiresClaim = action.RequiresClaim,
                DisabledReason = eligible ? action.DisabledReason : "当前用户没有该动作所需权限。"
            };
        }).ToList();

    private static WorkItemClaimStateDto ToClaimState(WorkItemIndex item, Guid userId) => new()
    {
        Id = item.Id,
        IsClaimed = item.ClaimedBy.HasValue,
        ClaimedByMe = item.ClaimedBy == userId,
        ClaimedAt = item.ClaimedAt
    };

    private static bool AssignmentOrgMatches(WorkItemAssignment assignment, Guid? orgId) =>
        !assignment.OrgId.HasValue || orgId.HasValue && assignment.OrgId == orgId.Value;

    private static string? Normalize(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
