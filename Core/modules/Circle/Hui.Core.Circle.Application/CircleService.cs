using System.Text.RegularExpressions;
using Hui.Core.Circle.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Poll;
using Hui.Core.System.Entities;
using Hui.Core.System.Users;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.Authorization;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Circle;

public sealed class CircleService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IPollBindingService pollBindingService) : ITransientDependency
{
    public async Task<Guid> CreateAsync(CreateCircleInput input, Guid userId)
    {
        var code = NormalizeCode(input.Code);
        var draft = Normalize(input);
        if (await db.Queryable<CircleInfo>().AnyAsync(x => x.Code == code))
            throw new UserFriendlyException("Circle 编码已存在。");

        var now = DateTime.UtcNow;
        var id = IdGenerator.New();
        var circle = new CircleInfo
        {
            Id = id,
            OwnerUserId = userId,
            Code = code,
            Name = draft.Name,
            Description = draft.Description,
            AvatarFileId = input.AvatarFileId,
            CoverFileId = input.CoverFileId,
            Visibility = draft.Visibility,
            JoinPolicy = draft.JoinPolicy,
            Status = CircleStatuses.Active,
            MemberCount = 1,
            Revision = 0,
            CreatedAt = now
        };
        var owner = new CircleMember
        {
            CircleId = id,
            UserId = userId,
            RoleCode = CircleMemberRoles.Owner,
            Status = CircleMemberStatuses.Active,
            JoinedAt = now
        };

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(circle).ExecuteCommandAsync();
            await db.Insertable(owner).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task UpdateAsync(Guid id, UpdateCircleInput input, Guid userId)
    {
        var draft = Normalize(input);
        var role = await GetActiveRoleAsync(id, userId);
        if (role is not (CircleMemberRoles.Owner or CircleMemberRoles.Admin))
            throw new AbpAuthorizationException("只有 Circle Owner 或 Admin 可以修改资料。");

        var now = DateTime.UtcNow;
        var affected = await db.Updateable<CircleInfo>()
            .SetColumns(x => new CircleInfo
            {
                Name = draft.Name,
                Description = draft.Description,
                AvatarFileId = input.AvatarFileId,
                CoverFileId = input.CoverFileId,
                Visibility = draft.Visibility,
                JoinPolicy = draft.JoinPolicy,
                Revision = x.Revision + 1,
                UpdatedAt = now
            })
            .Where(x => x.Id == id && x.Status != CircleStatuses.Disabled && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("Circle 状态或版本已变化，请刷新后重试。");
    }

    public async Task CloseAsync(Guid id, int expectedRevision, Guid userId)
    {
        var circle = await GetCircleRequiredAsync(id);
        if (circle.OwnerUserId != userId) throw new AbpAuthorizationException("只有 Circle Owner 可以关闭社区。");
        if (circle.Status == CircleStatuses.Closed) return;
        if (circle.Status != CircleStatuses.Active) throw new UserFriendlyException("当前 Circle 状态不能关闭。");

        var affected = await db.Updateable<CircleInfo>()
            .SetColumns(x => new CircleInfo
            {
                Status = CircleStatuses.Closed,
                Revision = x.Revision + 1,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(x => x.Id == id && x.Status == CircleStatuses.Active && x.Revision == expectedRevision)
            .ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("Circle 状态或版本已变化，请刷新后重试。");
    }

    public async Task<CircleDto?> GetAsync(Guid id, Guid? userId)
    {
        var circle = await db.Queryable<CircleInfo>().Where(x => x.Id == id).FirstAsync();
        if (circle == null || !await CanReadAsync(circle, userId)) return null;
        var role = userId.HasValue ? await GetActiveRoleAsync(id, userId.Value) : null;
        return ToDto(circle, role);
    }

    public async Task<CircleCursorResultDto> GetListAsync(CircleListQuery input, Guid? userId)
    {
        var limit = Math.Clamp(input.Limit, 1, CircleLimits.MaxPageSize);
        var query = db.Queryable<CircleInfo>();
        if (input.JoinedOnly)
        {
            if (!userId.HasValue) throw new AbpAuthorizationException("请先登录。");
            var uid = userId.Value;
            query = query.Where(x => x.Status != CircleStatuses.Disabled &&
                SqlFunc.Subqueryable<CircleMember>()
                    .Where(member => member.CircleId == x.Id && member.UserId == uid && member.Status == CircleMemberStatuses.Active)
                    .Any());
        }
        else
        {
            query = query.Where(x => x.Status == CircleStatuses.Active && x.Visibility == CircleVisibilities.Public);
        }

        if (!string.IsNullOrWhiteSpace(input.Keyword))
        {
            var keyword = input.Keyword.Trim();
            query = query.Where(x => x.Name.Contains(keyword) || x.Code.Contains(keyword));
        }
        if (input.BeforeCreatedAt.HasValue && input.BeforeId.HasValue)
        {
            query = query.Where(
                "(created_at, id) < (@beforeCreatedAt, @beforeId)",
                new { beforeCreatedAt = input.BeforeCreatedAt.Value, beforeId = input.BeforeId.Value });
        }
        else if (input.BeforeCreatedAt.HasValue)
        {
            query = query.Where(x => x.CreatedAt < input.BeforeCreatedAt.Value);
        }

        var rows = await query
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .OrderBy(x => x.Id, OrderByType.Desc)
            .Take(limit + 1)
            .ToListAsync();
        var hasMore = rows.Count > limit;
        if (hasMore) rows.RemoveAt(rows.Count - 1);

        var roleMap = new Dictionary<Guid, string>();
        if (userId.HasValue && rows.Count > 0)
        {
            var ids = rows.Select(x => x.Id).ToArray();
            var uid = userId.Value;
            var memberships = await db.Queryable<CircleMember>()
                .Where(x => ids.Contains(x.CircleId) && x.UserId == uid && x.Status == CircleMemberStatuses.Active)
                .Select(x => new { x.CircleId, x.RoleCode })
                .ToListAsync();
            roleMap = memberships.ToDictionary(x => x.CircleId, x => x.RoleCode);
        }

        return new CircleCursorResultDto
        {
            Items = rows.Select(x => ToDto(x, roleMap.GetValueOrDefault(x.Id))).ToList(),
            HasMore = hasMore,
            NextBeforeCreatedAt = hasMore && rows.Count > 0 ? rows[^1].CreatedAt : null,
            NextBeforeId = hasMore && rows.Count > 0 ? rows[^1].Id : null
        };
    }

    public async Task<CircleJoinResultDto> JoinAsync(Guid circleId, CircleJoinInput input, Guid userId)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await LockCircleAsync(circleId);
            var circle = await GetCircleRequiredAsync(circleId);
            if (circle.Status != CircleStatuses.Active) throw new UserFriendlyException("当前 Circle 不接受新成员。");
            if (await IsActiveMemberAsync(circleId, userId))
            {
                await unitOfWork.CommitAsync();
                return new CircleJoinResultDto { State = CircleJoinStates.Joined };
            }

            if (circle.JoinPolicy == CircleJoinPolicies.Open)
            {
                await ActivateMemberAsync(circleId, userId, CircleMemberRoles.Member, DateTime.UtcNow);
                await unitOfWork.CommitAsync();
                return new CircleJoinResultDto { State = CircleJoinStates.Joined };
            }

            if (circle.JoinPolicy == CircleJoinPolicies.Invite)
                throw new UserFriendlyException("当前 Circle 仅允许邀请加入。");

            var message = string.IsNullOrWhiteSpace(input.Message) ? null : input.Message.Trim();
            if (message?.Length > 500) throw new UserFriendlyException("申请说明不能超过 500 个字符。");
            var existing = await db.Queryable<CircleJoinRequest>()
                .Where(x => x.CircleId == circleId && x.UserId == userId && x.Status == CircleJoinRequestStatuses.Pending)
                .FirstAsync();
            if (existing != null)
            {
                await unitOfWork.CommitAsync();
                return new CircleJoinResultDto { State = CircleJoinStates.Pending, RequestId = existing.Id };
            }

            var request = new CircleJoinRequest
            {
                Id = IdGenerator.New(),
                CircleId = circleId,
                UserId = userId,
                Message = message,
                Status = CircleJoinRequestStatuses.Pending,
                CreatedAt = DateTime.UtcNow
            };
            var inserted = await db.Ado.ExecuteCommandAsync(
                """
                insert into circle_join_request(id,circle_id,user_id,message,status,created_at)
                values(@id,@circleId,@userId,@message,'pending',@createdAt)
                on conflict do nothing
                """,
                new SugarParameter("@id", request.Id),
                new SugarParameter("@circleId", circleId),
                new SugarParameter("@userId", userId),
                new SugarParameter("@message", (object?)message ?? DBNull.Value),
                new SugarParameter("@createdAt", request.CreatedAt));
            if (inserted == 0)
            {
                request = await db.Queryable<CircleJoinRequest>()
                    .Where(x => x.CircleId == circleId && x.UserId == userId && x.Status == CircleJoinRequestStatuses.Pending)
                    .FirstAsync() ?? throw new UserFriendlyException("加入申请状态已变化，请重试。");
            }
            await unitOfWork.CommitAsync();
            return new CircleJoinResultDto { State = CircleJoinStates.Pending, RequestId = request.Id };
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task LeaveAsync(Guid circleId, Guid userId)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await LockCircleAsync(circleId);
            var circle = await GetCircleRequiredAsync(circleId);
            if (circle.OwnerUserId == userId) throw new UserFriendlyException("Owner 不能直接退出 Circle，请先转移所有权。");

            var affected = await db.Updateable<CircleMember>()
                .SetColumns(x => new CircleMember { Status = CircleMemberStatuses.Left, UpdatedAt = DateTime.UtcNow })
                .Where(x => x.CircleId == circleId && x.UserId == userId && x.Status == CircleMemberStatuses.Active)
                .ExecuteCommandAsync();
            if (affected > 0) await DecrementMemberCountAsync(circleId);
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<CircleMemberCursorResultDto> GetMembersAsync(Guid circleId, CircleMemberListQuery input, Guid? viewerId)
    {
        var circle = await GetCircleRequiredAsync(circleId);
        if (!await CanReadAsync(circle, viewerId)) throw new AbpAuthorizationException("无权查看 Circle 成员。");
        var limit = Math.Clamp(input.Limit, 1, CircleLimits.MaxPageSize);
        var query = db.Queryable<CircleMember>().Where(x => x.CircleId == circleId && x.Status == CircleMemberStatuses.Active);
        if (input.BeforeJoinedAt.HasValue && input.BeforeUserId.HasValue)
        {
            query = query.Where(
                "(joined_at, user_id) < (@beforeJoinedAt, @beforeUserId)",
                new { beforeJoinedAt = input.BeforeJoinedAt.Value, beforeUserId = input.BeforeUserId.Value });
        }
        else if (input.BeforeJoinedAt.HasValue)
        {
            query = query.Where(x => x.JoinedAt < input.BeforeJoinedAt.Value);
        }
        var rows = await query
            .OrderBy(x => x.JoinedAt, OrderByType.Desc)
            .OrderBy(x => x.UserId, OrderByType.Desc)
            .Take(limit + 1)
            .ToListAsync();
        var hasMore = rows.Count > limit;
        if (hasMore) rows.RemoveAt(rows.Count - 1);
        return new CircleMemberCursorResultDto
        {
            Items = rows.Select(x => new CircleMemberDto { UserId = x.UserId, RoleCode = x.RoleCode, JoinedAt = x.JoinedAt }).ToList(),
            HasMore = hasMore,
            NextBeforeJoinedAt = hasMore && rows.Count > 0 ? rows[^1].JoinedAt : null,
            NextBeforeUserId = hasMore && rows.Count > 0 ? rows[^1].UserId : null
        };
    }

    public async Task AddMemberAsync(Guid circleId, AddCircleMemberInput input, Guid actorUserId)
    {
        if (input.UserId == Guid.Empty) throw new UserFriendlyException("用户不能为空。");
        await EnsureActiveUserAsync(input.UserId);
        var role = NormalizeAssignableRole(input.RoleCode);

        await unitOfWork.BeginAsync();
        try
        {
            await LockCircleAsync(circleId);
            var circle = await GetCircleRequiredAsync(circleId);
            if (circle.Status != CircleStatuses.Active) throw new UserFriendlyException("当前 Circle 不接受新成员。");
            var actorRole = await EnsureMemberManagerAsync(circleId, actorUserId);
            if (role == CircleMemberRoles.Admin && actorRole != CircleMemberRoles.Owner)
                throw new AbpAuthorizationException("只有 Owner 可以添加 Admin。");

            await ActivateMemberAsync(circleId, input.UserId, role, DateTime.UtcNow);
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task TransferOwnerAsync(Guid circleId, TransferCircleOwnerInput input, Guid actorUserId)
    {
        if (input.NewOwnerUserId == Guid.Empty) throw new UserFriendlyException("新 Owner 不能为空。");
        if (input.NewOwnerUserId == actorUserId) return;
        await EnsureActiveUserAsync(input.NewOwnerUserId);

        var circle = await GetCircleRequiredAsync(circleId);
        if (circle.OwnerUserId != actorUserId) throw new AbpAuthorizationException("只有 Circle Owner 可以转移所有权。");
        if (circle.Status == CircleStatuses.Disabled) throw new UserFriendlyException("已停用 Circle 不能转移所有权。");
        if (circle.Revision != input.ExpectedRevision) throw new UserFriendlyException("Circle 已被修改，请刷新后重试。");

        await unitOfWork.BeginAsync();
        try
        {
            var now = DateTime.UtcNow;
            var circleUpdated = await db.Updateable<CircleInfo>()
                .SetColumns(x => new CircleInfo
                {
                    OwnerUserId = input.NewOwnerUserId,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == circleId && x.OwnerUserId == actorUserId && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (circleUpdated == 0) throw new UserFriendlyException("Circle 状态或版本已变化，请刷新后重试。");

            var oldOwnerUpdated = await db.Updateable<CircleMember>()
                .SetColumns(x => new CircleMember { RoleCode = CircleMemberRoles.Admin, UpdatedAt = now })
                .Where(x => x.CircleId == circleId && x.UserId == actorUserId && x.Status == CircleMemberStatuses.Active && x.RoleCode == CircleMemberRoles.Owner)
                .ExecuteCommandAsync();
            if (oldOwnerUpdated == 0) throw new UserFriendlyException("Owner 成员状态异常，请刷新后重试。");

            var newOwnerUpdated = await db.Updateable<CircleMember>()
                .SetColumns(x => new CircleMember { RoleCode = CircleMemberRoles.Owner, UpdatedAt = now })
                .Where(x => x.CircleId == circleId && x.UserId == input.NewOwnerUserId && x.Status == CircleMemberStatuses.Active)
                .ExecuteCommandAsync();
            if (newOwnerUpdated == 0) throw new UserFriendlyException("新 Owner 必须是当前 Circle 的有效成员。");

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task ChangeMemberRoleAsync(Guid circleId, Guid memberUserId, ChangeCircleMemberRoleInput input, Guid actorUserId)
    {
        var role = NormalizeAssignableRole(input.RoleCode);
        await unitOfWork.BeginAsync();
        try
        {
            await LockCircleAsync(circleId);
            var circle = await GetCircleRequiredAsync(circleId);
            if (memberUserId == circle.OwnerUserId) throw new UserFriendlyException("Owner 角色不能通过成员接口修改。");
            var actorRole = await EnsureMemberManagerAsync(circleId, actorUserId);
            if (role == CircleMemberRoles.Admin && actorRole != CircleMemberRoles.Owner)
                throw new AbpAuthorizationException("只有 Owner 可以设置 Admin。");

            var target = await db.Queryable<CircleMember>()
                .Where(x => x.CircleId == circleId && x.UserId == memberUserId && x.Status == CircleMemberStatuses.Active)
                .FirstAsync() ?? throw new UserFriendlyException("成员不存在。");
            if (target.RoleCode == CircleMemberRoles.Admin && actorRole != CircleMemberRoles.Owner)
                throw new AbpAuthorizationException("只有 Owner 可以调整 Admin。");

            await db.Updateable<CircleMember>()
                .SetColumns(x => new CircleMember { RoleCode = role, UpdatedAt = DateTime.UtcNow })
                .Where(x => x.CircleId == circleId && x.UserId == memberUserId && x.Status == CircleMemberStatuses.Active)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task RemoveMemberAsync(Guid circleId, Guid memberUserId, Guid actorUserId)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await LockCircleAsync(circleId);
            var circle = await GetCircleRequiredAsync(circleId);
            if (memberUserId == circle.OwnerUserId) throw new UserFriendlyException("不能移除 Circle Owner。");
            var actorRole = await EnsureMemberManagerAsync(circleId, actorUserId);
            var target = await db.Queryable<CircleMember>()
                .Where(x => x.CircleId == circleId && x.UserId == memberUserId && x.Status == CircleMemberStatuses.Active)
                .FirstAsync();
            if (target == null)
            {
                await unitOfWork.CommitAsync();
                return;
            }
            if (target.RoleCode == CircleMemberRoles.Admin && actorRole != CircleMemberRoles.Owner)
                throw new AbpAuthorizationException("只有 Owner 可以移除 Admin。");

            var affected = await db.Updateable<CircleMember>()
                .SetColumns(x => new CircleMember { Status = CircleMemberStatuses.Removed, UpdatedAt = DateTime.UtcNow })
                .Where(x => x.CircleId == circleId && x.UserId == memberUserId && x.Status == CircleMemberStatuses.Active)
                .ExecuteCommandAsync();
            if (affected > 0) await DecrementMemberCountAsync(circleId);
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<List<CircleJoinRequestDto>> GetPendingJoinRequestsAsync(Guid circleId, Guid actorUserId)
    {
        await EnsureMemberManagerAsync(circleId, actorUserId);
        return await db.Queryable<CircleJoinRequest>()
            .Where(x => x.CircleId == circleId && x.Status == CircleJoinRequestStatuses.Pending)
            .OrderBy(x => x.CreatedAt, OrderByType.Asc)
            .Take(CircleLimits.MaxPageSize)
            .Select(x => new CircleJoinRequestDto
            {
                Id = x.Id,
                UserId = x.UserId,
                Message = x.Message,
                Status = x.Status,
                HandledBy = x.HandledBy,
                HandledAt = x.HandledAt,
                CreatedAt = x.CreatedAt
            })
            .ToListAsync();
    }

    public async Task ReviewJoinRequestAsync(Guid circleId, Guid requestId, ReviewCircleJoinRequestInput input, Guid actorUserId)
    {
        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            await LockCircleAsync(circleId);
            await EnsureMemberManagerAsync(circleId, actorUserId);
            var request = await db.Queryable<CircleJoinRequest>()
                .Where(x => x.Id == requestId && x.CircleId == circleId && x.Status == CircleJoinRequestStatuses.Pending)
                .FirstAsync() ?? throw new UserFriendlyException("加入申请不存在或已处理。");

            var nextStatus = input.Approve ? CircleJoinRequestStatuses.Approved : CircleJoinRequestStatuses.Rejected;
            var affected = await db.Updateable<CircleJoinRequest>()
                .SetColumns(x => new CircleJoinRequest
                {
                    Status = nextStatus,
                    HandledBy = actorUserId,
                    HandledAt = now,
                    UpdatedAt = now
                })
                .Where(x => x.Id == requestId && x.Status == CircleJoinRequestStatuses.Pending)
                .ExecuteCommandAsync();
            if (affected == 0) throw new UserFriendlyException("加入申请状态已变化，请刷新后重试。");

            if (input.Approve)
            {
                var circle = await GetCircleRequiredAsync(circleId);
                if (circle.Status != CircleStatuses.Active) throw new UserFriendlyException("当前 Circle 不接受新成员。");
                await ActivateMemberAsync(circleId, request.UserId, CircleMemberRoles.Member, now);
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public Task BindPollAsync(Guid circleId, Guid pollId, Guid userId) =>
        pollBindingService.BindAsync(pollId, PollBindingTargetTypes.Circle, circleId, "primary", userId);

    public Task<Guid?> GetLatestPollIdAsync(Guid circleId, Guid? userId) =>
        pollBindingService.GetPrimaryPollIdAsync(PollBindingTargetTypes.Circle, circleId, userId);

    private async Task<int> ActivateMemberAsync(Guid circleId, Guid userId, string role, DateTime now)
    {
        var affected = await db.Ado.ExecuteCommandAsync(
            """
            insert into circle_member(circle_id,user_id,role_code,status,joined_at,updated_at)
            values(@circleId,@userId,@role,'active',@now,@now)
            on conflict(circle_id,user_id) do update
               set role_code = excluded.role_code,
                   status = 'active',
                   joined_at = excluded.joined_at,
                   updated_at = excluded.updated_at
             where circle_member.status <> 'active'
            """,
            new SugarParameter("@circleId", circleId),
            new SugarParameter("@userId", userId),
            new SugarParameter("@role", role),
            new SugarParameter("@now", now));
        if (affected > 0)
        {
            await db.Updateable<CircleInfo>()
                .SetColumns(x => new CircleInfo { MemberCount = x.MemberCount + 1, UpdatedAt = now })
                .Where(x => x.Id == circleId)
                .ExecuteCommandAsync();
        }
        await db.Updateable<CircleJoinRequest>()
            .SetColumns(x => new CircleJoinRequest
            {
                Status = CircleJoinRequestStatuses.Cancelled,
                HandledAt = now,
                UpdatedAt = now
            })
            .Where(x => x.CircleId == circleId && x.UserId == userId && x.Status == CircleJoinRequestStatuses.Pending)
            .ExecuteCommandAsync();
        return affected;
    }

    private Task<int> DecrementMemberCountAsync(Guid circleId) =>
        db.Updateable<CircleInfo>()
            .SetColumns(x => new CircleInfo { MemberCount = x.MemberCount - 1, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == circleId && x.MemberCount > 0)
            .ExecuteCommandAsync();

    private async Task<bool> CanReadAsync(CircleInfo circle, Guid? userId)
    {
        if (circle.Status == CircleStatuses.Disabled) return false;
        if (circle.Visibility is CircleVisibilities.Public or CircleVisibilities.Unlisted) return true;
        return userId.HasValue && await IsActiveMemberAsync(circle.Id, userId.Value);
    }

    private Task<bool> IsActiveMemberAsync(Guid circleId, Guid userId) =>
        db.Queryable<CircleMember>()
            .AnyAsync(x => x.CircleId == circleId && x.UserId == userId && x.Status == CircleMemberStatuses.Active);

    private async Task EnsureActiveUserAsync(Guid userId)
    {
        if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == userId && x.State == UserStates.Active))
            throw new UserFriendlyException("用户不存在或已停用。");
    }

    private async Task<string?> GetActiveRoleAsync(Guid circleId, Guid userId) =>
        await db.Queryable<CircleMember>()
            .Where(x => x.CircleId == circleId && x.UserId == userId && x.Status == CircleMemberStatuses.Active)
            .Select(x => x.RoleCode)
            .FirstAsync();

    private async Task<string> EnsureMemberManagerAsync(Guid circleId, Guid userId)
    {
        var role = await GetActiveRoleAsync(circleId, userId);
        if (role is not (CircleMemberRoles.Owner or CircleMemberRoles.Admin))
            throw new AbpAuthorizationException("只有 Circle Owner 或 Admin 可以管理成员。");
        return role;
    }

    private async Task<CircleInfo> GetCircleRequiredAsync(Guid id) =>
        await db.Queryable<CircleInfo>().Where(x => x.Id == id).FirstAsync()
        ?? throw new UserFriendlyException("Circle 不存在。");

    private async Task LockCircleAsync(Guid circleId)
    {
        var locked = await db.Ado.SqlQueryAsync<Guid>(
            "select id from circle where id = @circleId for update",
            new SugarParameter("@circleId", circleId));
        if (locked.Count == 0) throw new UserFriendlyException("Circle 不存在。");
    }

    private static CircleDto ToDto(CircleInfo circle, string? role) => new()
    {
        Id = circle.Id,
        OwnerUserId = circle.OwnerUserId,
        Code = circle.Code,
        Name = circle.Name,
        Description = circle.Description,
        AvatarFileId = circle.AvatarFileId,
        CoverFileId = circle.CoverFileId,
        Visibility = circle.Visibility,
        JoinPolicy = circle.JoinPolicy,
        Status = circle.Status,
        MemberCount = circle.MemberCount,
        Revision = circle.Revision,
        IsMember = role != null,
        MyRole = role,
        CreatedAt = circle.CreatedAt,
        UpdatedAt = circle.UpdatedAt
    };

    private static CircleDraft Normalize(SaveCircleInput input)
    {
        var name = input.Name.Trim();
        var description = string.IsNullOrWhiteSpace(input.Description) ? null : input.Description.Trim();
        if (string.IsNullOrWhiteSpace(name)) throw new UserFriendlyException("Circle 名称不能为空。");
        if (name.Length > CircleLimits.MaxNameLength) throw new UserFriendlyException("Circle 名称过长。");
        if (description?.Length > CircleLimits.MaxDescriptionLength) throw new UserFriendlyException("Circle 说明过长。");

        var visibility = input.Visibility.Trim().ToLowerInvariant();
        if (visibility is not (CircleVisibilities.Public or CircleVisibilities.Unlisted or CircleVisibilities.Private))
            throw new UserFriendlyException("不支持的 Circle 可见性。");
        var joinPolicy = input.JoinPolicy.Trim().ToLowerInvariant();
        if (joinPolicy is not (CircleJoinPolicies.Open or CircleJoinPolicies.Application or CircleJoinPolicies.Invite))
            throw new UserFriendlyException("不支持的 Circle 加入策略。");
        return new CircleDraft(name, description, visibility, joinPolicy);
    }

    private static string NormalizeCode(string code)
    {
        var value = code.Trim().ToLowerInvariant();
        if (!Regex.IsMatch(value, "^[a-z0-9][a-z0-9_-]{2,63}$"))
            throw new UserFriendlyException("Circle 编码仅支持 3-64 位小写字母、数字、下划线和短横线。");
        return value;
    }

    private static string NormalizeAssignableRole(string role)
    {
        var value = role.Trim().ToLowerInvariant();
        if (value is not (CircleMemberRoles.Admin or CircleMemberRoles.Moderator or CircleMemberRoles.Member))
            throw new UserFriendlyException("成员角色无效。");
        return value;
    }

    private sealed record CircleDraft(string Name, string? Description, string Visibility, string JoinPolicy);
}
