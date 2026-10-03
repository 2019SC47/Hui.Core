using Hui.Core.Identifiers;
using Hui.Core.Poll.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using System.Text.Json;
using Volo.Abp;
using Volo.Abp.Authorization;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Poll;

public sealed class PollService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    PollBindingService bindingService) : ITransientDependency
{
    public async Task<Guid> CreateAsync(CreatePollInput input, Guid userId)
    {
        var draft = NormalizeDraft(input);
        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        var poll = new PollInfo
        {
            Id = id,
            CreatorUserId = userId,
            Title = draft.Title,
            Description = draft.Description,
            Status = PollStatuses.Draft,
            ChoiceMode = draft.ChoiceMode,
            MinChoices = draft.MinChoices,
            MaxChoices = draft.MaxChoices,
            AllowChange = draft.AllowChange,
            AnonymousMode = PollAnonymousModes.HiddenIdentity,
            ResultPolicy = draft.ResultPolicy,
            VoterPolicy = PollVoterPolicies.Authenticated,
            StartsAt = input.StartsAt,
            EndsAt = input.EndsAt,
            Revision = 0,
            ResultRevision = 0,
            CreatedAt = now
        };
        var options = BuildOptions(id, draft.Options, now);

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(poll).ExecuteCommandAsync();
            await db.Insertable(options).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task UpdateAsync(Guid id, UpdatePollInput input, Guid userId)
    {
        var draft = NormalizeDraft(input);
        var poll = await db.Queryable<PollInfo>().Where(x => x.Id == id).FirstAsync();
        if (poll == null) throw new UserFriendlyException("投票不存在。");
        EnsureOwner(poll, userId);
        if (poll.Status != PollStatuses.Draft) throw new UserFriendlyException("只有草稿投票可以修改规则和选项。");
        if (poll.Revision != input.ExpectedRevision) throw new UserFriendlyException("投票已被修改，请刷新后重试。");

        var now = DateTime.UtcNow;
        var options = BuildOptions(id, draft.Options, now);
        await unitOfWork.BeginAsync();
        try
        {
            var affected = await db.Updateable<PollInfo>()
                .SetColumns(x => new PollInfo
                {
                    Title = draft.Title,
                    Description = draft.Description,
                    ChoiceMode = draft.ChoiceMode,
                    MinChoices = draft.MinChoices,
                    MaxChoices = draft.MaxChoices,
                    AllowChange = draft.AllowChange,
                    ResultPolicy = draft.ResultPolicy,
                    StartsAt = input.StartsAt,
                    EndsAt = input.EndsAt,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.Status == PollStatuses.Draft && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (affected == 0) throw new UserFriendlyException("投票状态或版本已变化，请刷新后重试。");

            await db.Deleteable<PollOption>().Where(x => x.PollId == id).ExecuteCommandAsync();
            await db.Insertable(options).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task PublishAsync(Guid id, int expectedRevision, Guid userId)
    {
        var poll = await db.Queryable<PollInfo>().Where(x => x.Id == id).FirstAsync();
        if (poll == null) throw new UserFriendlyException("投票不存在。");
        EnsureOwner(poll, userId);
        if (poll.Status == PollStatuses.Published) return;
        if (poll.Status != PollStatuses.Draft) throw new UserFriendlyException("当前投票状态不能发布。");
        if (poll.Revision != expectedRevision) throw new UserFriendlyException("投票已被修改，请刷新后重试。");

        var optionCount = await db.Queryable<PollOption>().Where(x => x.PollId == id && x.Enabled).CountAsync();
        if (optionCount < 2) throw new UserFriendlyException("投票至少需要两个可用选项。");
        EnsureChoiceRule(poll.ChoiceMode, poll.MinChoices, poll.MaxChoices, optionCount);

        var now = DateTime.UtcNow;
        var affected = await db.Updateable<PollInfo>()
            .SetColumns(x => new PollInfo
            {
                Status = PollStatuses.Published,
                Revision = x.Revision + 1,
                ResultRevision = x.ResultRevision + 1,
                UpdatedAt = now
            })
            .Where(x => x.Id == id && x.Status == PollStatuses.Draft && x.Revision == expectedRevision)
            .ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("投票状态或版本已变化，请刷新后重试。");
    }

    public async Task CloseAsync(Guid id, int expectedRevision, Guid userId)
    {
        var poll = await db.Queryable<PollInfo>().Where(x => x.Id == id).FirstAsync();
        if (poll == null) throw new UserFriendlyException("投票不存在。");
        EnsureOwner(poll, userId);
        if (poll.Status == PollStatuses.Closed) return;
        if (poll.Status != PollStatuses.Published) throw new UserFriendlyException("只有已发布投票可以关闭。");
        if (poll.Revision != expectedRevision) throw new UserFriendlyException("投票已被修改，请刷新后重试。");

        var now = DateTime.UtcNow;
        var affected = await db.Updateable<PollInfo>()
            .SetColumns(x => new PollInfo
            {
                Status = PollStatuses.Closed,
                ClosedAt = now,
                Revision = x.Revision + 1,
                ResultRevision = x.ResultRevision + 1,
                UpdatedAt = now
            })
            .Where(x => x.Id == id && x.Status == PollStatuses.Published && x.Revision == expectedRevision)
            .ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("投票状态或版本已变化，请刷新后重试。");
    }

    public async Task<PollDto?> GetAsync(Guid id, Guid? viewerId)
    {
        var poll = await db.Queryable<PollInfo>().Where(x => x.Id == id).FirstAsync();
        if (poll == null || poll.Status == PollStatuses.Draft && poll.CreatorUserId != viewerId) return null;
        if (!await bindingService.CanReadAsync(id, viewerId)) return null;

        var options = await GetOptionsAsync(id);
        return ToDto(poll, options, DateTime.UtcNow);
    }

    public async Task<PollBallotDto> SubmitBallotAsync(Guid pollId, SubmitPollBallotInput input, Guid userId)
    {
        if (input.ClientCommandId == Guid.Empty) throw new UserFriendlyException("clientCommandId 不能为空。");
        var optionIds = NormalizeOptionIds(input.OptionIds);

        var replayed = await db.Queryable<PollBallot>()
            .Where(x => x.PollId == pollId && x.VoterUserId == userId && x.ClientCommandId == input.ClientCommandId)
            .FirstAsync();
        if (replayed != null) return await GetReplayAsync(replayed, optionIds);

        var archivedCommand = await db.Queryable<PollBallotCommand>()
            .Where(x => x.PollId == pollId && x.VoterUserId == userId && x.ClientCommandId == input.ClientCommandId)
            .FirstAsync();
        if (archivedCommand != null) return await GetArchivedReplayAsync(archivedCommand, optionIds);

        var poll = await db.Queryable<PollInfo>().Where(x => x.Id == pollId).FirstAsync();
        if (poll == null) throw new UserFriendlyException("投票不存在。");
        EnsureVotingRule(poll);
        EnsureOpenForVoting(poll, DateTime.UtcNow);
        EnsureSelectedCount(poll, optionIds.Count);
        if (!await bindingService.CanVoteAsync(pollId, userId)) throw new AbpAuthorizationException("当前用户无权参与该投票。");

        var validOptionIds = await db.Queryable<PollOption>()
            .Where(x => x.PollId == pollId && x.Enabled && optionIds.Contains(x.Id))
            .Select(x => x.Id)
            .ToListAsync();
        if (validOptionIds.Count != optionIds.Count) throw new UserFriendlyException("包含不存在或已停用的投票选项。");

        var currentBallot = await db.Queryable<PollBallot>()
            .Where(x => x.PollId == pollId && x.VoterUserId == userId && x.Status == PollBallotStatuses.Valid)
            .FirstAsync();
        if (currentBallot == null)
        {
            if (input.ExpectedRevision.HasValue && input.ExpectedRevision.Value != 0)
                throw new UserFriendlyException("首次投票不能使用非零 expectedRevision。");
            return await CreateBallotAsync(poll, optionIds, input.ClientCommandId, userId);
        }

        if (!poll.AllowChange) throw new UserFriendlyException("你已经提交过投票。");
        if (!input.ExpectedRevision.HasValue || input.ExpectedRevision.Value != currentBallot.Revision)
            throw new UserFriendlyException("投票记录已被修改，请刷新后重试。");

        var currentOptionIds = await GetBallotOptionIdsAsync(currentBallot.Id);
        if (currentOptionIds.SequenceEqual(optionIds))
        {
            return ToBallotDto(currentBallot, optionIds, false);
        }

        return await ChangeBallotAsync(poll, currentBallot, currentOptionIds, optionIds, input.ClientCommandId);
    }

    private async Task<PollBallotDto> CreateBallotAsync(
        PollInfo poll,
        IReadOnlyCollection<Guid> optionIds,
        Guid clientCommandId,
        Guid userId)
    {
        var now = DateTime.UtcNow;
        var ballot = new PollBallot
        {
            Id = IdGenerator.New(),
            PollId = poll.Id,
            VoterUserId = userId,
            Revision = 0,
            SubmittedAt = now,
            Status = PollBallotStatuses.Valid,
            ClientCommandId = clientCommandId
        };
        var choices = optionIds.Select(optionId => new PollBallotChoice
        {
            BallotId = ballot.Id,
            OptionId = optionId,
            CreatedAt = now
        }).ToList();

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(ballot).ExecuteCommandAsync();
            await db.Insertable(choices).ExecuteCommandAsync();

            var pollUpdated = await db.Updateable<PollInfo>()
                .SetColumns(x => x.TotalBallots == x.TotalBallots + 1)
                .SetColumns(x => x.TotalChoices == x.TotalChoices + optionIds.Count)
                .SetColumns(x => x.ResultRevision == x.ResultRevision + 1)
                .Where(x => x.Id == poll.Id && x.Status == PollStatuses.Published &&
                    (!x.StartsAt.HasValue || x.StartsAt <= now) &&
                    (!x.EndsAt.HasValue || x.EndsAt > now))
                .ExecuteCommandAsync();
            if (pollUpdated == 0) throw new UserFriendlyException("投票尚未开始或已经结束。");

            var optionUpdated = await db.Updateable<PollOption>()
                .SetColumns(x => x.VoteCount == x.VoteCount + 1)
                .Where(x => x.PollId == poll.Id && x.Enabled && optionIds.Contains(x.Id))
                .ExecuteCommandAsync();
            if (optionUpdated != optionIds.Count) throw new UserFriendlyException("投票选项状态已变化，请重试。");

            await unitOfWork.CommitAsync();
            return ToBallotDto(ballot, optionIds, false);
        }
        catch
        {
            await unitOfWork.RollbackAsync();

            var commandBallot = await db.Queryable<PollBallot>()
                .Where(x => x.PollId == poll.Id && x.VoterUserId == userId && x.ClientCommandId == clientCommandId)
                .FirstAsync();
            if (commandBallot != null) return await GetReplayAsync(commandBallot, optionIds);

            if (await db.Queryable<PollBallot>()
                .AnyAsync(x => x.PollId == poll.Id && x.VoterUserId == userId && x.Status == PollBallotStatuses.Valid))
                throw new UserFriendlyException("你已经提交过投票。");
            throw;
        }
    }

    private async Task<PollBallotDto> ChangeBallotAsync(
        PollInfo poll,
        PollBallot ballot,
        IReadOnlyCollection<Guid> currentOptionIds,
        IReadOnlyCollection<Guid> nextOptionIds,
        Guid clientCommandId)
    {
        var now = DateTime.UtcNow;
        var added = nextOptionIds.Except(currentOptionIds).ToList();
        var removed = currentOptionIds.Except(nextOptionIds).ToList();
        var choiceDelta = nextOptionIds.Count - currentOptionIds.Count;

        await unitOfWork.BeginAsync();
        try
        {
            var pollUpdated = await db.Updateable<PollInfo>()
                .SetColumns(x => x.TotalChoices == x.TotalChoices + choiceDelta)
                .SetColumns(x => x.ResultRevision == x.ResultRevision + 1)
                .Where(x => x.Id == poll.Id && x.Status == PollStatuses.Published &&
                    (!x.StartsAt.HasValue || x.StartsAt <= now) &&
                    (!x.EndsAt.HasValue || x.EndsAt > now))
                .ExecuteCommandAsync();
            if (pollUpdated == 0) throw new UserFriendlyException("投票尚未开始或已经结束。");

            if (removed.Count > 0)
            {
                var removedUpdated = await db.Updateable<PollOption>()
                    .SetColumns(x => x.VoteCount == x.VoteCount - 1)
                    .Where(x => x.PollId == poll.Id && x.VoteCount > 0 && removed.Contains(x.Id))
                    .ExecuteCommandAsync();
                if (removedUpdated != removed.Count) throw new UserFriendlyException("投票计数异常，请管理员执行 recount 后重试。");
            }

            if (added.Count > 0)
            {
                var addedUpdated = await db.Updateable<PollOption>()
                    .SetColumns(x => x.VoteCount == x.VoteCount + 1)
                    .Where(x => x.PollId == poll.Id && x.Enabled && added.Contains(x.Id))
                    .ExecuteCommandAsync();
                if (addedUpdated != added.Count) throw new UserFriendlyException("投票选项状态已变化，请重试。");
            }

            if (ballot.ClientCommandId.HasValue)
            {
                await SaveArchivedCommandAsync(
                    ballot,
                    ballot.ClientCommandId.Value,
                    ballot.Revision,
                    currentOptionIds,
                    ballot.UpdatedAt ?? ballot.SubmittedAt);
            }

            await db.Deleteable<PollBallotChoice>().Where(x => x.BallotId == ballot.Id).ExecuteCommandAsync();
            await db.Insertable(nextOptionIds.Select(optionId => new PollBallotChoice
            {
                BallotId = ballot.Id,
                OptionId = optionId,
                CreatedAt = now
            }).ToList()).ExecuteCommandAsync();

            var ballotUpdated = await db.Updateable<PollBallot>()
                .SetColumns(x => new PollBallot
                {
                    Revision = x.Revision + 1,
                    ClientCommandId = clientCommandId,
                    UpdatedAt = now
                })
                .Where(x => x.Id == ballot.Id && x.Status == PollBallotStatuses.Valid && x.Revision == ballot.Revision)
                .ExecuteCommandAsync();
            if (ballotUpdated == 0) throw new UserFriendlyException("投票记录已被修改，请刷新后重试。");

            await unitOfWork.CommitAsync();
            ballot.Revision += 1;
            ballot.ClientCommandId = clientCommandId;
            ballot.UpdatedAt = now;
            return ToBallotDto(ballot, nextOptionIds, false);
        }
        catch
        {
            await unitOfWork.RollbackAsync();

            var current = await db.Queryable<PollBallot>()
                .Where(x => x.Id == ballot.Id)
                .FirstAsync();
            if (current?.ClientCommandId == clientCommandId) return await GetReplayAsync(current, nextOptionIds);

            var archived = await db.Queryable<PollBallotCommand>()
                .Where(x => x.PollId == poll.Id && x.VoterUserId == ballot.VoterUserId && x.ClientCommandId == clientCommandId)
                .FirstAsync();
            if (archived != null) return await GetArchivedReplayAsync(archived, nextOptionIds);
            if (current != null && current.Revision != ballot.Revision)
                throw new UserFriendlyException("投票记录已被修改，请刷新后重试。");
            throw;
        }
    }

    public async Task<PollBallotDto?> GetMyBallotAsync(Guid pollId, Guid userId)
    {
        if (!await bindingService.CanReadAsync(pollId, userId)) return null;
        var ballot = await db.Queryable<PollBallot>()
            .Where(x => x.PollId == pollId && x.VoterUserId == userId && x.Status == PollBallotStatuses.Valid)
            .FirstAsync();
        if (ballot == null) return null;
        var optionIds = await GetBallotOptionIdsAsync(ballot.Id);
        return ToBallotDto(ballot, optionIds, false);
    }

    public async Task<PollResultDto?> GetResultAsync(Guid pollId, Guid? viewerId)
    {
        var poll = await db.Queryable<PollInfo>().Where(x => x.Id == pollId).FirstAsync();
        if (poll == null || poll.Status == PollStatuses.Draft && poll.CreatorUserId != viewerId) return null;
        if (!await bindingService.CanReadAsync(pollId, viewerId)) return null;

        var now = DateTime.UtcNow;
        var visible = await CanViewResultAsync(poll, viewerId, now);
        if (!visible)
        {
            return new PollResultDto
            {
                PollId = poll.Id,
                Status = GetEffectiveStatus(poll, now),
                Visible = false,
                ResultRevision = poll.ResultRevision
            };
        }

        var options = await db.Queryable<PollOption>()
            .Where(x => x.PollId == pollId)
            .OrderBy(x => x.Sort)
            .OrderBy(x => x.OptionNo)
            .Select(x => new PollResultOptionDto
            {
                Id = x.Id,
                OptionNo = x.OptionNo,
                Text = x.Text,
                Enabled = x.Enabled,
                VoteCount = x.VoteCount,
                Sort = x.Sort
            })
            .ToListAsync();

        return new PollResultDto
        {
            PollId = poll.Id,
            Status = GetEffectiveStatus(poll, now),
            Visible = true,
            ResultRevision = poll.ResultRevision,
            TotalBallots = poll.TotalBallots,
            TotalChoices = poll.TotalChoices,
            Options = options
        };
    }

    private async Task<List<PollOptionDto>> GetOptionsAsync(Guid pollId) =>
        await db.Queryable<PollOption>()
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
            })
            .ToListAsync();

    private async Task<PollBallotDto> GetReplayAsync(PollBallot ballot, IReadOnlyCollection<Guid> optionIds)
    {
        var storedOptionIds = await GetBallotOptionIdsAsync(ballot.Id);
        if (!storedOptionIds.SequenceEqual(optionIds))
            throw new UserFriendlyException("clientCommandId 已用于不同投票内容。");
        return ToBallotDto(ballot, storedOptionIds, true);
    }

    private async Task<PollBallotDto> GetArchivedReplayAsync(PollBallotCommand command, IReadOnlyCollection<Guid> optionIds)
    {
        var storedOptionIds = JsonSerializer.Deserialize<List<Guid>>(command.OptionIds) ?? [];
        storedOptionIds.Sort();
        if (!storedOptionIds.SequenceEqual(optionIds))
            throw new UserFriendlyException("clientCommandId 已用于不同投票内容。");

        var ballot = await db.Queryable<PollBallot>().Where(x => x.Id == command.BallotId).FirstAsync();
        return new PollBallotDto
        {
            Id = command.BallotId,
            PollId = command.PollId,
            Status = ballot?.Status ?? PollBallotStatuses.Valid,
            Revision = command.BallotRevision,
            SubmittedAt = command.CreatedAt,
            OptionIds = storedOptionIds,
            Replayed = true
        };
    }

    private Task SaveArchivedCommandAsync(
        PollBallot ballot,
        Guid clientCommandId,
        int ballotRevision,
        IReadOnlyCollection<Guid> optionIds,
        DateTime commandAt) =>
        db.Insertable(new PollBallotCommand
        {
            PollId = ballot.PollId,
            VoterUserId = ballot.VoterUserId ?? throw new UserFriendlyException("当前匿名投票暂不支持改票。"),
            ClientCommandId = clientCommandId,
            BallotId = ballot.Id,
            BallotRevision = ballotRevision,
            OptionIds = JsonSerializer.Serialize(optionIds.OrderBy(x => x)),
            CreatedAt = commandAt
        }).ExecuteCommandAsync();

    private async Task<List<Guid>> GetBallotOptionIdsAsync(Guid ballotId) =>
        await db.Queryable<PollBallotChoice>()
            .Where(x => x.BallotId == ballotId)
            .OrderBy(x => x.OptionId)
            .Select(x => x.OptionId)
            .ToListAsync();

    private async Task<bool> CanViewResultAsync(PollInfo poll, Guid? viewerId, DateTime now)
    {
        if (poll.ResultPolicy == PollResultPolicies.Always) return true;
        if (poll.ResultPolicy == PollResultPolicies.AdminOnly) return viewerId.HasValue && poll.CreatorUserId == viewerId.Value;
        if (poll.ResultPolicy == PollResultPolicies.AfterEnd) return GetEffectiveStatus(poll, now) == PollStatuses.Closed;
        if (poll.ResultPolicy == PollResultPolicies.AfterVote && viewerId.HasValue)
        {
            return await db.Queryable<PollBallot>()
                .AnyAsync(x => x.PollId == poll.Id && x.VoterUserId == viewerId.Value && x.Status == PollBallotStatuses.Valid);
        }
        return false;
    }

    private static PollBallotDto ToBallotDto(PollBallot ballot, IReadOnlyCollection<Guid> optionIds, bool replayed) => new()
    {
        Id = ballot.Id,
        PollId = ballot.PollId,
        Status = ballot.Status,
        Revision = ballot.Revision,
        SubmittedAt = ballot.SubmittedAt,
        OptionIds = optionIds.OrderBy(x => x).ToList(),
        Replayed = replayed
    };

    private static PollDto ToDto(PollInfo poll, List<PollOptionDto> options, DateTime now) => new()
    {
        Id = poll.Id,
        CreatorUserId = poll.CreatorUserId,
        Title = poll.Title,
        Description = poll.Description,
        Status = GetEffectiveStatus(poll, now),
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

    private static PollDraft NormalizeDraft(SavePollInput input)
    {
        var title = input.Title.Trim();
        var description = string.IsNullOrWhiteSpace(input.Description) ? null : input.Description.Trim();
        if (string.IsNullOrWhiteSpace(title)) throw new UserFriendlyException("投票标题不能为空。");
        if (title.Length > 300) throw new UserFriendlyException("投票标题不能超过 300 个字符。");
        if (description?.Length > 2000) throw new UserFriendlyException("投票说明不能超过 2000 个字符。");
        if (input.StartsAt.HasValue && input.EndsAt.HasValue && input.EndsAt <= input.StartsAt)
            throw new UserFriendlyException("结束时间必须晚于开始时间。");
        if (input.Options.Count is < 2 or > PollLimits.MaxOptions)
            throw new UserFriendlyException($"投票选项数量必须在 2 到 {PollLimits.MaxOptions} 之间。");

        var options = input.Options.Select(x => new PollDraftOption
        {
            Text = x.Text.Trim(),
            Description = string.IsNullOrWhiteSpace(x.Description) ? null : x.Description.Trim(),
            Sort = x.Sort
        }).ToList();
        if (options.Any(x => string.IsNullOrWhiteSpace(x.Text))) throw new UserFriendlyException("投票选项不能为空。");
        if (options.Any(x => x.Text.Length > 500)) throw new UserFriendlyException("投票选项不能超过 500 个字符。");
        if (options.Any(x => x.Description?.Length > 1000)) throw new UserFriendlyException("投票选项说明不能超过 1000 个字符。");

        var choiceMode = input.ChoiceMode.Trim().ToLowerInvariant();
        EnsureChoiceRule(choiceMode, input.MinChoices, input.MaxChoices, options.Count);
        var resultPolicy = input.ResultPolicy.Trim().ToLowerInvariant();
        if (resultPolicy is not (PollResultPolicies.Always or PollResultPolicies.AfterVote or PollResultPolicies.AfterEnd or PollResultPolicies.AdminOnly))
            throw new UserFriendlyException("不支持的结果展示策略。");

        return new PollDraft
        {
            Title = title,
            Description = description,
            ChoiceMode = choiceMode,
            MinChoices = input.MinChoices,
            MaxChoices = input.MaxChoices,
            AllowChange = input.AllowChange,
            ResultPolicy = resultPolicy,
            Options = options
        };
    }

    private static void EnsureChoiceRule(string choiceMode, int minChoices, int maxChoices, int optionCount)
    {
        if (choiceMode == PollChoiceModes.Single)
        {
            if (minChoices != 1 || maxChoices != 1) throw new UserFriendlyException("单选投票的 minChoices/maxChoices 必须为 1。");
            return;
        }
        if (choiceMode != PollChoiceModes.Multiple) throw new UserFriendlyException("不支持的投票选择模式。");
        if (minChoices < 1 || maxChoices < minChoices || maxChoices > optionCount || maxChoices > PollLimits.MaxChoicesPerBallot)
            throw new UserFriendlyException("多选投票的 minChoices/maxChoices 无效。");
    }

    private static void EnsureSelectedCount(PollInfo poll, int selectedCount)
    {
        if (selectedCount < poll.MinChoices || selectedCount > poll.MaxChoices)
            throw new UserFriendlyException($"请选择 {poll.MinChoices} 到 {poll.MaxChoices} 个选项。");
    }

    private static List<Guid> NormalizeOptionIds(List<Guid>? optionIds)
    {
        if (optionIds == null || optionIds.Count == 0) throw new UserFriendlyException("请选择投票选项。");
        if (optionIds.Count > PollLimits.MaxChoicesPerBallot) throw new UserFriendlyException("选择的投票选项过多。");
        if (optionIds.Any(x => x == Guid.Empty)) throw new UserFriendlyException("投票选项无效。");
        var normalized = optionIds.Distinct().OrderBy(x => x).ToList();
        if (normalized.Count != optionIds.Count) throw new UserFriendlyException("投票选项不能重复。");
        return normalized;
    }

    private static List<PollOption> BuildOptions(Guid pollId, List<PollDraftOption> options, DateTime now) =>
        options.Select((option, index) => new PollOption
        {
            Id = IdGenerator.New(),
            PollId = pollId,
            OptionNo = index + 1,
            Text = option.Text,
            Description = option.Description,
            Enabled = true,
            Sort = option.Sort,
            CreatedAt = now
        }).ToList();

    private static void EnsureOwner(PollInfo poll, Guid userId)
    {
        if (poll.CreatorUserId != userId) throw new AbpAuthorizationException("只能维护自己创建的投票。");
    }

    private static void EnsureVotingRule(PollInfo poll)
    {
        if (poll.ChoiceMode is not (PollChoiceModes.Single or PollChoiceModes.Multiple))
            throw new UserFriendlyException("当前投票模式暂不支持。");
        if (poll.VoterPolicy != PollVoterPolicies.Authenticated)
            throw new UserFriendlyException("当前版本只支持登录用户投票。");
    }

    private static void EnsureOpenForVoting(PollInfo poll, DateTime now)
    {
        if (poll.Status != PollStatuses.Published) throw new UserFriendlyException("投票尚未发布或已经关闭。");
        if (poll.StartsAt.HasValue && poll.StartsAt > now) throw new UserFriendlyException("投票尚未开始。");
        if (poll.EndsAt.HasValue && poll.EndsAt <= now) throw new UserFriendlyException("投票已经结束。");
    }

    private static string GetEffectiveStatus(PollInfo poll, DateTime now) =>
        poll.Status == PollStatuses.Published && poll.EndsAt.HasValue && poll.EndsAt <= now
            ? PollStatuses.Closed
            : poll.Status;

    private sealed class PollDraft
    {
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string ChoiceMode { get; set; } = PollChoiceModes.Single;
        public int MinChoices { get; set; }
        public int MaxChoices { get; set; }
        public bool AllowChange { get; set; }
        public string ResultPolicy { get; set; } = PollResultPolicies.Always;
        public List<PollDraftOption> Options { get; set; } = [];
    }

    private sealed class PollDraftOption
    {
        public string Text { get; set; } = string.Empty;
        public string? Description { get; set; }
        public int Sort { get; set; }
    }
}
