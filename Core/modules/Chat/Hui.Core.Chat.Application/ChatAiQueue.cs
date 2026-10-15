using Hui.Core.AI;
using Hui.Core.Chat.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Social.Entities;
using Hui.Core.System.Entities;
using Microsoft.Extensions.Options;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Chat;

public sealed class ChatAiQueue(ISqlSugarClient db, IOptions<ChatAiOptions> options, IAiPersonaChatService model) : ITransientDependency
{
    public async Task<bool> EnqueueAsync(ChatMessage message)
    {
        if (!options.Value.Enabled || message.IsAiGenerated || message.MessageType != ChatMessageTypes.Text) return false;
        var profile = await FindProfileAsync(message.SessionId, message.SenderId);
        if (profile == null) return false;
        await EnsureParticipantsAsync(message.SessionId, message.SenderId, profile.UserId);
        var setting = await db.Queryable<ChatAiSessionSetting>().Where(x => x.SessionId == message.SessionId).FirstAsync();
        var now = DateTime.UtcNow;
        await db.Insertable(new ChatAiReplyJob { SourceMessageId = message.Id, SessionId = message.SessionId,
            UserId = message.SenderId, BotUserId = profile.UserId, ModelCode = setting?.ModelCode ?? profile.ModelCode,
            ProfileRevision = profile.Revision, CreatedAt = now, UpdatedAt = now, NextAttemptAt = now }).ExecuteCommandAsync();
        return true;
    }

    public async Task<ChatAiStateDto> GetStateAsync(Guid sessionId, Guid userId)
    {
        if (!await db.Queryable<ChatMember>().AnyAsync(x => x.SessionId == sessionId && x.UserId == userId))
            throw new UserFriendlyException("你不是该会话成员。");
        if (!options.Value.Enabled) return new(false, false, null, null, [], null, null, null);
        var profile = await FindProfileAsync(sessionId, userId);
        if (profile == null) return new(true, false, null, null, [], null, null, null);
        await EnsureParticipantsAsync(sessionId, userId, profile.UserId);
        var setting = await db.Queryable<ChatAiSessionSetting>().Where(x => x.SessionId == sessionId).FirstAsync();
        var job = await db.Queryable<ChatAiReplyJob>().Where(x => x.SessionId == sessionId && x.UserId == userId)
            .OrderByDescending(x => x.CreatedAt).FirstAsync();
        var models = (await model.GetModelStatesAsync()).Where(x => !x.IsExternal)
            .Select(x => new ChatAiModelDto(x.Code, x.RemoteModel, x.Available, x.Reason)).ToList();
        return new(true, true, profile.UserId, setting?.ModelCode ?? profile.ModelCode, models,
            job?.SourceMessageId, job?.State, job?.FailureCode);
    }

    public async Task SetModelAsync(Guid sessionId, Guid userId, string modelCode)
    {
        var state = await GetStateAsync(sessionId, userId);
        if (!state.IsAi) throw new UserFriendlyException("本会话未启用AI自动回复。");
        if (!state.Models.Any(x => x.Code == modelCode && x.Available == true)) throw new UserFriendlyException("所选本地模型尚不可用。");
        await db.Storageable(new ChatAiSessionSetting { SessionId = sessionId, ModelCode = modelCode,
            UpdatedBy = userId, UpdatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    }

    public async Task RetryAsync(Guid sessionId, Guid userId, Guid sourceId)
    {
        var state = await GetStateAsync(sessionId, userId);
        if (!state.IsAi) throw new UserFriendlyException("本会话未启用AI自动回复。");
        var profile = await FindProfileAsync(sessionId, userId);
        if (!await db.Queryable<ChatMessage>().AnyAsync(x => x.Id == sourceId && x.SessionId == sessionId && x.SenderId == userId && x.MessageType == ChatMessageTypes.Text))
            throw new UserFriendlyException("原消息不存在或已撤回。");
        if (await db.Updateable<ChatAiReplyJob>().SetColumns(x => new ChatAiReplyJob { State = "pending", Attempts = 0,
                ModelCode = state.ModelCode!, ProfileRevision = profile!.Revision, NextAttemptAt = DateTime.UtcNow,
                FailureCode = null, LeaseId = null, LeaseUntil = null, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.SourceMessageId == sourceId && x.SessionId == sessionId && x.UserId == userId && x.State == "failed").ExecuteCommandAsync() == 0)
            throw new UserFriendlyException("只有失败的AI回复可以重试。");
    }

    public async Task<ChatAiReplyJob?> ClaimAsync()
    {
        if (!options.Value.Enabled) return null;
        var now = DateTime.UtcNow;
        var job = await db.Queryable<ChatAiReplyJob>()
            .Where(x => (x.State == "pending" && x.NextAttemptAt <= now) || (x.State == "running" && x.LeaseUntil <= now))
            .Where(x => !SqlFunc.Subqueryable<ChatAiReplyJob>().Where(other => other.SessionId == x.SessionId
                && other.SourceMessageId != x.SourceMessageId && other.State == "running" && other.LeaseUntil > now).Any())
            .OrderBy(x => x.CreatedAt).FirstAsync();
        if (job == null) return null;
        if (job.Attempts >= 5)
        {
            await db.Updateable<ChatAiReplyJob>().SetColumns(x => new ChatAiReplyJob { State = "failed", FailureCode = "attempts_exhausted", UpdatedAt = now })
                .Where(x => x.SourceMessageId == job.SourceMessageId && x.State == "running" && x.LeaseUntil <= now).ExecuteCommandAsync();
            return null;
        }
        var leaseId = IdGenerator.New();
        var leaseUntil = now.AddMinutes(15);
        if (await db.Updateable<ChatAiReplyJob>().SetColumns(x => new ChatAiReplyJob { State = "running", Attempts = x.Attempts + 1,
                LeaseId = leaseId, LeaseUntil = leaseUntil, UpdatedAt = now })
            .Where(x => x.SourceMessageId == job.SourceMessageId && x.Attempts == job.Attempts
                && ((x.State == "pending" && x.NextAttemptAt <= now) || (x.State == "running" && x.LeaseUntil <= now))).ExecuteCommandAsync() == 0) return null;
        job.State = "running"; job.LeaseId = leaseId; job.LeaseUntil = leaseUntil; job.Attempts++;
        return job;
    }

    public async Task<ChatAiUserProfile> ValidateAsync(ChatAiReplyJob job)
    {
        if (!options.Value.Enabled) throw new UserFriendlyException("AI自动回复已关闭。");
        var profile = await FindProfileAsync(job.SessionId, job.UserId);
        if (profile == null || profile.UserId != job.BotUserId || profile.Revision != job.ProfileRevision)
            throw new UserFriendlyException("AI角色配置已变化。");
        await EnsureParticipantsAsync(job.SessionId, job.UserId, job.BotUserId);
        if (!await db.Queryable<ChatMessage>().AnyAsync(x => x.Id == job.SourceMessageId && x.SessionId == job.SessionId
            && x.SenderId == job.UserId && x.MessageType == ChatMessageTypes.Text)) throw new UserFriendlyException("原消息已撤回或不可读。");
        return profile;
    }

    public Task ReleaseAsync(ChatAiReplyJob job, bool canceled, string failureCode, bool terminal = false)
    {
        var now = DateTime.UtcNow;
        var nextAttemptAt = now.AddSeconds(Math.Min(120, job.Attempts * 10));
        var state = canceled ? "canceled" : terminal || job.Attempts >= 5 ? "failed" : "pending";
        return db.Updateable<ChatAiReplyJob>().SetColumns(x => new ChatAiReplyJob
        {
            State = state,
            FailureCode = failureCode, NextAttemptAt = nextAttemptAt,
            LeaseId = null, LeaseUntil = null, UpdatedAt = now
        }).Where(x => x.SourceMessageId == job.SourceMessageId && x.LeaseId == job.LeaseId && x.State == "running").ExecuteCommandAsync();
    }

    private async Task<ChatAiUserProfile?> FindProfileAsync(Guid sessionId, Guid userId)
    {
        if (await db.Queryable<ChatAiUserProfile>().AnyAsync(x => x.UserId == userId && x.Enabled)) return null;
        return await db.Queryable<ChatSession, ChatMember, ChatAiUserProfile>((session, member, profile) =>
                session.Id == member.SessionId && member.UserId == profile.UserId)
            .Where((session, member, profile) => session.Id == sessionId && session.Type == ChatSessionTypes.Private
                && session.MemberCount == 2 && member.UserId != userId && profile.Enabled)
            .Select((session, member, profile) => profile).FirstAsync();
    }

    private async Task EnsureParticipantsAsync(Guid sessionId, Guid userId, Guid botId)
    {
        if (await db.Queryable<ChatMember>().CountAsync(x => x.SessionId == sessionId) != 2
            || !await db.Queryable<ChatMember>().AnyAsync(x => x.SessionId == sessionId && x.UserId == userId))
            throw new UserFriendlyException("私聊成员已变化。");
        var ids = new[] { userId, botId };
        if (await db.Queryable<SUser>().CountAsync(x => ids.Contains(x.Id) && x.State == 1) != 2)
            throw new UserFriendlyException("聊天账号已停用。");
        if (await db.Queryable<SocialBlock>().AnyAsync(x => (x.UserId == userId && x.BlockedUserId == botId)
            || (x.UserId == botId && x.BlockedUserId == userId))) throw new UserFriendlyException("私聊存在拉黑关系。");
    }
}
