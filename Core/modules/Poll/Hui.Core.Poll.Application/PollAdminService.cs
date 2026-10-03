using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Poll.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Poll;

public sealed class PollAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IPollMaintenanceService maintenanceService) : ITransientDependency
{
    public async Task<PageResult<PollAdminListItemDto>> GetPageAsync(PollAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var status = input.Status?.Trim().ToLowerInvariant();
        var query = db.Queryable<PollInfo>()
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Title.Contains(keyword!))
            .WhereIF(!string.IsNullOrWhiteSpace(status), x => x.Status == status)
            .WhereIF(input.CreatorUserId.HasValue, x => x.CreatorUserId == input.CreatorUserId!.Value)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new PollAdminListItemDto
            {
                Id = x.Id,
                CreatorUserId = x.CreatorUserId,
                Title = x.Title,
                Status = x.Status,
                ChoiceMode = x.ChoiceMode,
                AllowChange = x.AllowChange,
                TotalBallots = x.TotalBallots,
                TotalChoices = x.TotalChoices,
                Revision = x.Revision,
                ResultRevision = x.ResultRevision,
                EndsAt = x.EndsAt,
                CreatedAt = x.CreatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<PollAdminListItemDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PollAdminDetailDto?> GetAsync(Guid pollId)
    {
        var poll = await db.Queryable<PollInfo>().Where(x => x.Id == pollId).FirstAsync();
        if (poll == null) return null;

        var options = await db.Queryable<PollOption>()
            .Where(x => x.PollId == pollId)
            .OrderBy(x => x.Sort)
            .OrderBy(x => x.OptionNo)
            .Select(x => new PollOptionDto
            {
                Id = x.Id,
                OptionNo = x.OptionNo,
                Text = x.Text,
                Description = x.Description,
                Enabled = x.Enabled,
                Sort = x.Sort
            }).ToListAsync();

        var bindings = await db.Queryable<PollBinding>()
            .Where(x => x.PollId == pollId)
            .OrderBy(x => x.CreatedAt)
            .Select(x => new PollBindingDto
            {
                PollId = x.PollId,
                TargetType = x.TargetType,
                TargetId = x.TargetId,
                BindRole = x.BindRole
            }).ToListAsync();

        var audits = await db.Queryable<PollGovernanceAudit>()
            .Where(x => x.PollId == pollId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Take(20)
            .Select(x => new PollGovernanceAuditDto
            {
                Id = x.Id,
                PollId = x.PollId,
                BallotId = x.BallotId,
                Action = x.Action,
                Reason = x.Reason,
                OperatorUserId = x.OperatorUserId,
                BeforeStatus = x.BeforeStatus,
                AfterStatus = x.AfterStatus,
                BallotRevision = x.BallotRevision,
                BeforeResultRevision = x.BeforeResultRevision,
                AfterResultRevision = x.AfterResultRevision,
                CreatedAt = x.CreatedAt
            }).ToListAsync();

        return new PollAdminDetailDto
        {
            Poll = MapPoll(poll, options),
            TotalBallots = poll.TotalBallots,
            TotalChoices = poll.TotalChoices,
            Bindings = bindings,
            RecentAudits = audits
        };
    }

    public async Task CloseAsync(Guid pollId, PollGovernanceInput input, Guid operatorUserId)
    {
        var reason = NormalizeReason(input.Reason);
        var poll = await db.Queryable<PollInfo>().Where(x => x.Id == pollId).FirstAsync();
        if (poll == null) throw new UserFriendlyException("投票不存在。");
        if (poll.Status == PollStatuses.Closed) return;
        if (poll.Status != PollStatuses.Published) throw new UserFriendlyException("只有已发布投票可以关闭。");
        if (poll.Revision != input.ExpectedRevision) throw new UserFriendlyException("投票已被修改，请刷新后重试。");

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            var affected = await db.Updateable<PollInfo>()
                .SetColumns(x => new PollInfo
                {
                    Status = PollStatuses.Closed,
                    ClosedAt = now,
                    Revision = x.Revision + 1,
                    ResultRevision = x.ResultRevision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == pollId && x.Status == PollStatuses.Published && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (affected == 0) throw new UserFriendlyException("投票状态或版本已变化，请刷新后重试。");

            await db.Insertable(new PollGovernanceAudit
            {
                Id = IdGenerator.New(),
                PollId = pollId,
                Action = PollGovernanceActions.AdminClose,
                Reason = reason,
                OperatorUserId = operatorUserId,
                BeforeStatus = poll.Status,
                AfterStatus = PollStatuses.Closed,
                BeforeResultRevision = poll.ResultRevision,
                AfterResultRevision = poll.ResultRevision + 1,
                CreatedAt = now
            }).ExecuteCommandAsync();

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task InvalidateBallotAsync(Guid pollId, InvalidatePollBallotInput input, Guid operatorUserId)
    {
        if (input.BallotId == Guid.Empty) throw new UserFriendlyException("ballotId 不能为空。");
        var reason = NormalizeReason(input.Reason);
        var now = DateTime.UtcNow;

        await unitOfWork.BeginAsync();
        try
        {
            var locked = await db.Ado.SqlQueryAsync<Guid>(
                "select id from poll where id = @pollId for update",
                new SugarParameter("@pollId", pollId));
            if (locked.Count == 0) throw new UserFriendlyException("投票不存在。");

            var poll = await db.Queryable<PollInfo>().Where(x => x.Id == pollId).FirstAsync();
            var ballot = await db.Queryable<PollBallot>()
                .Where(x => x.Id == input.BallotId && x.PollId == pollId)
                .FirstAsync();
            if (ballot == null) throw new UserFriendlyException("投票记录不存在。");
            if (ballot.Status != PollBallotStatuses.Valid) throw new UserFriendlyException("只有有效票可以作废。");
            if (ballot.Revision != input.ExpectedRevision) throw new UserFriendlyException("投票记录已被修改，请刷新后重试。");

            var optionIds = await db.Queryable<PollBallotChoice>()
                .Where(x => x.BallotId == ballot.Id)
                .Select(x => x.OptionId)
                .ToListAsync();

            var pollUpdated = await db.Updateable<PollInfo>()
                .SetColumns(x => x.TotalBallots == x.TotalBallots - 1)
                .SetColumns(x => x.TotalChoices == x.TotalChoices - optionIds.Count)
                .SetColumns(x => x.ResultRevision == x.ResultRevision + 1)
                .SetColumns(x => x.UpdatedAt == now)
                .Where(x => x.Id == pollId && x.TotalBallots > 0 && x.TotalChoices >= optionIds.Count)
                .ExecuteCommandAsync();
            if (pollUpdated == 0) throw new UserFriendlyException("投票计数异常，请先执行 recount。");

            if (optionIds.Count > 0)
            {
                var optionUpdated = await db.Updateable<PollOption>()
                    .SetColumns(x => x.VoteCount == x.VoteCount - 1)
                    .Where(x => x.PollId == pollId && x.VoteCount > 0 && optionIds.Contains(x.Id))
                    .ExecuteCommandAsync();
                if (optionUpdated != optionIds.Count) throw new UserFriendlyException("选项计数异常，请先执行 recount。");
            }

            var ballotUpdated = await db.Updateable<PollBallot>()
                .SetColumns(x => new PollBallot
                {
                    Status = PollBallotStatuses.Invalid,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == ballot.Id && x.Status == PollBallotStatuses.Valid && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (ballotUpdated == 0) throw new UserFriendlyException("投票记录已被修改，请刷新后重试。");

            await db.Insertable(new PollGovernanceAudit
            {
                Id = IdGenerator.New(),
                PollId = pollId,
                BallotId = ballot.Id,
                Action = PollGovernanceActions.InvalidateBallot,
                Reason = reason,
                OperatorUserId = operatorUserId,
                BeforeStatus = PollBallotStatuses.Valid,
                AfterStatus = PollBallotStatuses.Invalid,
                BallotRevision = ballot.Revision + 1,
                BeforeResultRevision = poll.ResultRevision,
                AfterResultRevision = poll.ResultRevision + 1,
                CreatedAt = now
            }).ExecuteCommandAsync();

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public Task RecountAsync(Guid pollId, PollRecountInput input, Guid operatorUserId) =>
        maintenanceService.RecountAsync(pollId, operatorUserId, NormalizeReason(input.Reason));

    private static PollDto MapPoll(PollInfo poll, List<PollOptionDto> options) => new()
    {
        Id = poll.Id,
        CreatorUserId = poll.CreatorUserId,
        Title = poll.Title,
        Description = poll.Description,
        Status = poll.Status,
        ChoiceMode = poll.ChoiceMode,
        MinChoices = poll.MinChoices,
        MaxChoices = poll.MaxChoices,
        AllowChange = poll.AllowChange,
        AnonymousMode = poll.AnonymousMode,
        ResultPolicy = poll.ResultPolicy,
        VoterPolicy = poll.VoterPolicy,
        StartsAt = poll.StartsAt,
        EndsAt = poll.EndsAt,
        ClosedAt = poll.ClosedAt,
        Revision = poll.Revision,
        ResultRevision = poll.ResultRevision,
        CreatedAt = poll.CreatedAt,
        UpdatedAt = poll.UpdatedAt,
        Options = options
    };

    private static string NormalizeReason(string reason)
    {
        reason = reason?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(reason)) throw new UserFriendlyException("治理原因不能为空。");
        if (reason.Length > 500) throw new UserFriendlyException("治理原因不能超过 500 个字符。");
        return reason;
    }
}
