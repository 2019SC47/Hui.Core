using Hui.Core.Chat.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.Social.Entities;
using Hui.Core.Storage.Files;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;
using Volo.Abp.EventBus.Local;
using Microsoft.Extensions.Logging;

namespace Hui.Core.Chat;

public sealed class ChatService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IChatNotifier notifier,
    IChatPresenceTracker presence,
    StorageService storageService,
    ILocalEventBus localEventBus,
    ILogger<ChatService> logger,
    ChatAiQueue? aiQueue = null) : ITransientDependency
{
    private const string ChatMessageFileBizType = "chat-message";

    public async Task<List<ChatSessionDto>> GetSessionsAsync(Guid userId)
    {
        var memberships = await db.Queryable<ChatMember>()
            .Where(x => x.UserId == userId && !x.IsHidden)
            .ToListAsync();
        if (memberships.Count == 0)
        {
            return [];
        }

        var sessionIds = memberships.Select(x => x.SessionId).ToList();
        var sessions = await db.Queryable<ChatSession>()
            .Where(x => sessionIds.Contains(x.Id))
            .ToListAsync();

        var privateSessionIds = sessions.Where(x => x.Type == ChatSessionTypes.Private).Select(x => x.Id).ToList();
        var privateMembers = privateSessionIds.Count == 0
            ? []
            : await db.Queryable<ChatMember>()
                .Where(x => privateSessionIds.Contains(x.SessionId) && x.UserId != userId)
                .ToListAsync();

        var lastMessageIds = sessions.Where(x => x.LastMessageId.HasValue).Select(x => x.LastMessageId!.Value).ToList();
        var lastMessages = lastMessageIds.Count == 0
            ? []
            : await db.Queryable<ChatMessage>().Where(x => lastMessageIds.Contains(x.Id)).ToListAsync();

        var userIds = privateMembers.Select(x => x.UserId)
            .Concat(lastMessages.Select(x => x.SenderId))
            .Distinct()
            .ToList();
        var users = await GetUsersAsync(userIds);
        var membershipMap = memberships.ToDictionary(x => x.SessionId);
        var privateMemberMap = privateMembers.ToDictionary(x => x.SessionId, x => x.UserId);
        var lastMessageMap = lastMessages.ToDictionary(x => x.Id);

        var result = sessions.Select(session =>
        {
            var membership = membershipMap[session.Id];
            var dto = new ChatSessionDto
            {
                Id = session.Id,
                Type = session.Type,
                Name = session.Name,
                Avatar = session.Avatar,
                OwnerId = session.OwnerId,
                Description = session.Description,
                IsPublic = session.IsPublic,
                BizType = session.BizType,
                BizId = session.BizId,
                MemberCount = session.MemberCount,
                OnlineCount = presence.GetSessionOnlineCount(session.Id),
                UnreadCount = membership.UnreadCount,
                LastSequence = session.NextSequence,
                LastChangeSequence = session.NextChangeSequence,
                IsTop = membership.IsTop,
                IsMuted = membership.IsMuted
            };

            if (session.LastMessageId.HasValue && lastMessageMap.TryGetValue(session.LastMessageId.Value, out var message))
            {
                var sender = users.GetValueOrDefault(message.SenderId);
                dto.LastMessage = ToMessageDto(message, sender.Name, sender.Avatar);
            }

            if (session.Type == ChatSessionTypes.Private && privateMemberMap.TryGetValue(session.Id, out var otherUserId))
            {
                var other = users.GetValueOrDefault(otherUserId);
                dto.Name = other.Name;
                dto.Avatar = other.Avatar;
            }

            return dto;
        }).ToList();

        return result
            .OrderByDescending(x => x.IsTop)
            .ThenByDescending(x => x.LastMessage?.CreatedAt ?? DateTime.MinValue)
            .ToList();
    }

    public async Task<ChatSessionSettingsDto> GetSettingsAsync(Guid sessionId, Guid userId)
    {
        var member = await db.Queryable<ChatMember>()
            .Where(x => x.SessionId == sessionId && x.UserId == userId)
            .FirstAsync();
        if (member == null) throw new UserFriendlyException("你不是该会话成员。");
        return new ChatSessionSettingsDto { IsTop = member.IsTop, IsMuted = member.IsMuted };
    }

    public async Task UpdateSettingsAsync(Guid sessionId, UpdateChatSessionSettingsInput input, Guid userId)
    {
        var affected = await db.Updateable<ChatMember>()
            .SetColumns(x => new ChatMember { IsTop = input.IsTop, IsMuted = input.IsMuted, IsHidden = false })
            .Where(x => x.SessionId == sessionId && x.UserId == userId)
            .ExecuteCommandAsync();
        if (affected == 0) throw new UserFriendlyException("你不是该会话成员。");
    }

    public async Task HideSessionAsync(Guid sessionId, Guid userId)
    {
        await unitOfWork.BeginAsync();
        try
        {
            if (await db.Updateable<ChatSession>()
                    .SetColumns(x => new ChatSession { MessageCount = x.MessageCount })
                    .Where(x => x.Id == sessionId)
                    .ExecuteCommandAsync() == 0)
                throw new UserFriendlyException("会话不存在。");
            var session = await db.Queryable<ChatSession>().Where(x => x.Id == sessionId).FirstAsync();
            var affected = await db.Updateable<ChatMember>()
                .SetColumns(x => new ChatMember
                {
                    IsHidden = true,
                    IsTop = false,
                    LastReadMessageId = session.LastMessageId,
                    LastReadSequence = session.NextSequence,
                    UnreadCount = 0
                })
                .Where(x => x.SessionId == sessionId && x.UserId == userId)
                .ExecuteCommandAsync();
            if (affected == 0) throw new UserFriendlyException("你不是该会话成员。");
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<Guid> CreatePrivateAsync(Guid userId, Guid targetUserId)
    {
        if (userId == targetUserId)
        {
            throw new UserFriendlyException("不能和自己创建私聊。");
        }
        if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == targetUserId && x.State == 1))
        {
            throw new UserFriendlyException("目标用户不存在或已禁用。");
        }
        if (await IsBlockedBetweenAsync(userId, targetUserId))
        {
            throw new UserFriendlyException("双方存在拉黑关系，不能创建私聊。");
        }

        var privateKey = BuildPrivateKey(userId, targetUserId);
        var existingId = await db.Queryable<ChatSession>()
            .Where(x => x.PrivateKey == privateKey)
            .Select(x => x.Id)
            .FirstAsync();
        if (existingId != Guid.Empty)
        {
            await db.Updateable<ChatMember>()
                .SetColumns(x => new ChatMember { IsHidden = false })
                .Where(x => x.SessionId == existingId && x.UserId == userId)
                .ExecuteCommandAsync();
            return existingId;
        }

        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new ChatSession
            {
                Id = id,
                Type = ChatSessionTypes.Private,
                PrivateKey = privateKey,
                MemberCount = 2,
                CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Insertable(new[]
            {
                new ChatMember { SessionId = id, UserId = userId, JoinedAt = now },
                new ChatMember { SessionId = id, UserId = targetUserId, JoinedAt = now }
            }).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public Task<Guid> CreateGroupAsync(CreateGroupChatInput input, Guid userId) =>
        CreateMultiUserSessionAsync(ChatSessionTypes.Group, input.Name, input.Avatar, null, false, null, null, input.MemberIds, userId);

    public async Task UpdateGroupAsync(Guid sessionId, UpdateGroupChatInput input, Guid userId)
    {
        var session = await GetSessionAsync(sessionId);
        if (session.Type != ChatSessionTypes.Group)
        {
            throw new UserFriendlyException("只有群聊支持修改群名称和头像。");
        }
        await EnsureOwnerAsync(session, userId);

        var name = input.Name.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new UserFriendlyException("群名称不能为空。");
        }
        if (name.Length > 100)
        {
            throw new UserFriendlyException("群名称最多 100 个字符。");
        }
        var avatar = string.IsNullOrWhiteSpace(input.Avatar) ? null : input.Avatar.Trim();
        if (avatar?.Length > 500)
        {
            throw new UserFriendlyException("群头像地址最多 500 个字符。");
        }

        await db.Updateable<ChatSession>()
            .SetColumns(x => new ChatSession
            {
                Name = name,
                Avatar = avatar,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(x => x.Id == sessionId)
            .ExecuteCommandAsync();

        var memberIds = await db.Queryable<ChatMember>()
            .Where(x => x.SessionId == sessionId)
            .Select(x => x.UserId)
            .ToListAsync();
        await notifier.SessionChangedAsync(sessionId, memberIds);
    }

    public Task<Guid> CreateRoomAsync(CreateRoomInput input, Guid userId) =>
        CreateMultiUserSessionAsync(
            ChatSessionTypes.Room,
            input.Name,
            input.Avatar,
            input.Description,
            input.IsPublic,
            input.BizType,
            input.BizId,
            [],
            userId);

    public async Task<PageResult<ChatRoomDto>> GetRoomsAsync(ChatRoomQuery input)
    {
        var query = db.Queryable<ChatSession>()
            .Where(x => x.Type == ChatSessionTypes.Room && x.IsPublic)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Name!.Contains(input.Keyword!))
            .WhereIF(!string.IsNullOrWhiteSpace(input.BizType), x => x.BizType == input.BizType)
            .WhereIF(input.BizId.HasValue, x => x.BizId == input.BizId)
            .OrderBy(x => x.MemberCount, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc);

        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        var items = rows.Select(x => new ChatRoomDto
        {
            Id = x.Id,
            Name = x.Name ?? string.Empty,
            Avatar = x.Avatar,
            Description = x.Description,
            BizType = x.BizType,
            BizId = x.BizId,
            MemberCount = x.MemberCount,
            OnlineCount = presence.GetSessionOnlineCount(x.Id),
            CreatedAt = x.CreatedAt
        }).ToList();
        return new PageResult<ChatRoomDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<List<ChatMemberDto>> GetMembersAsync(Guid sessionId, Guid userId)
    {
        await EnsureMemberAsync(sessionId, userId);
        var rows = await db.Queryable<ChatMember>()
            .Where(x => x.SessionId == sessionId)
            .OrderBy(x => x.JoinedAt)
            .ToListAsync();
        return await FillMemberUsersAsync(rows);
    }

    public async Task AddMemberAsync(Guid sessionId, Guid targetUserId, Guid userId)
    {
        var session = await GetSessionAsync(sessionId);
        if (session.Type == ChatSessionTypes.Private)
        {
            throw new UserFriendlyException("私聊不能增加成员。");
        }
        await EnsureOwnerAsync(session, userId);
        if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == targetUserId && x.State == 1))
        {
            throw new UserFriendlyException("用户不存在或已禁用。");
        }
        if (await db.Queryable<ChatMember>().AnyAsync(x => x.SessionId == sessionId && x.UserId == targetUserId))
        {
            return;
        }
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new ChatMember
            {
                SessionId = sessionId,
                UserId = targetUserId,
                JoinedAt = DateTime.UtcNow
            }).ExecuteCommandAsync();
            await db.Updateable<ChatSession>()
                .SetColumns(x => x.MemberCount == x.MemberCount + 1)
                .Where(x => x.Id == sessionId)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<int> AddMembersAsync(Guid sessionId, IReadOnlyCollection<Guid> targetUserIds, Guid userId)
    {
        var session = await GetSessionAsync(sessionId);
        if (session.Type == ChatSessionTypes.Private)
        {
            throw new UserFriendlyException("私聊不能增加成员。");
        }
        await EnsureOwnerAsync(session, userId);

        var ids = targetUserIds.Where(x => x != Guid.Empty && x != userId).Distinct().ToList();
        if (ids.Count == 0) return 0;
        if (session.MemberCount + ids.Count > 200)
        {
            throw new UserFriendlyException("第一版单个群聊/聊天室最多 200 人。");
        }

        var validUserIds = await db.Queryable<SUser>()
            .Where(x => ids.Contains(x.Id) && x.State == 1)
            .Select(x => x.Id)
            .ToListAsync();
        if (validUserIds.Count != ids.Count)
        {
            throw new UserFriendlyException("邀请列表中存在无效或已禁用用户。");
        }

        var existingIds = await db.Queryable<ChatMember>()
            .Where(x => x.SessionId == sessionId && ids.Contains(x.UserId))
            .Select(x => x.UserId)
            .ToListAsync();
        var existingSet = existingIds.ToHashSet();
        var addIds = ids.Where(x => !existingSet.Contains(x)).ToList();
        if (addIds.Count == 0) return 0;

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(addIds.Select(id => new ChatMember
            {
                SessionId = sessionId,
                UserId = id,
                JoinedAt = now
            }).ToList()).ExecuteCommandAsync();
            await db.Updateable<ChatSession>()
                .SetColumns(x => x.MemberCount == x.MemberCount + addIds.Count)
                .Where(x => x.Id == sessionId)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return addIds.Count;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task RemoveMemberAsync(Guid sessionId, Guid targetUserId, Guid userId)
    {
        var session = await GetSessionAsync(sessionId);
        if (session.Type == ChatSessionTypes.Private)
        {
            throw new UserFriendlyException("私聊不能移除成员。");
        }
        await EnsureOwnerAsync(session, userId);
        if (targetUserId == session.OwnerId)
        {
            throw new UserFriendlyException("不能移除群主/聊天室创建人。");
        }

        await unitOfWork.BeginAsync();
        try
        {
            var affected = await db.Deleteable<ChatMember>()
                .Where(x => x.SessionId == sessionId && x.UserId == targetUserId)
                .ExecuteCommandAsync();
            if (affected > 0)
            {
                await db.Updateable<ChatSession>()
                    .SetColumns(x => x.MemberCount == x.MemberCount - 1)
                    .Where(x => x.Id == sessionId)
                    .ExecuteCommandAsync();
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task UpdateMyNicknameAsync(Guid sessionId, string? nickname, Guid userId)
    {
        var normalized = string.IsNullOrWhiteSpace(nickname) ? null : nickname.Trim();
        if (normalized?.Length > 100)
        {
            throw new UserFriendlyException("群昵称最多 100 个字符。");
        }
        var affected = await db.Updateable<ChatMember>()
            .SetColumns(x => new ChatMember { Nickname = normalized })
            .Where(x => x.SessionId == sessionId && x.UserId == userId)
            .ExecuteCommandAsync();
        if (affected == 0)
        {
            throw new UserFriendlyException("你不是该会话成员。");
        }
    }

    public async Task JoinRoomAsync(Guid sessionId, Guid userId)
    {
        var session = await GetSessionAsync(sessionId);
        if (session.Type != ChatSessionTypes.Room)
        {
            throw new UserFriendlyException("只有聊天室支持主动加入。");
        }
        if (await db.Queryable<ChatMember>().AnyAsync(x => x.SessionId == sessionId && x.UserId == userId))
        {
            return;
        }
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new ChatMember
            {
                SessionId = sessionId,
                UserId = userId,
                JoinedAt = DateTime.UtcNow
            }).ExecuteCommandAsync();
            await db.Updateable<ChatSession>()
                .SetColumns(x => x.MemberCount == x.MemberCount + 1)
                .Where(x => x.Id == sessionId)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<ChatMessageDto>> GetMessagesAsync(Guid sessionId, ChatMessageQuery input, Guid userId)
    {
        await EnsureMemberAsync(sessionId, userId);
        var query = db.Queryable<ChatMessage>()
            .Where(x => x.SessionId == sessionId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.MessageType), x => x.MessageType == input.MessageType!.Trim().ToLowerInvariant())
            .WhereIF(input.From.HasValue, x => x.CreatedAt >= input.From!.Value)
            .WhereIF(input.To.HasValue, x => x.CreatedAt <= input.To!.Value)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc);
        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        var items = await FillMessageUsersAsync(rows);
        return new PageResult<ChatMessageDto>(items, total.Value, input.PageIndex, input.PageSize);
    }


    public async Task<ChatMessageHistoryDto> GetMessageHistoryAsync(Guid sessionId, ChatMessageHistoryQuery input, Guid userId)
    {
        await EnsureMemberAsync(sessionId, userId);
        if (input.BeforeSequence.HasValue && input.BeforeSequence.Value <= 0)
            throw new UserFriendlyException("beforeSequence 必须大于 0。");
        if (input.Limit is < 1 or > 100) throw new UserFriendlyException("limit 必须在 1 到 100 之间。");

        var query = db.Queryable<ChatMessage>()
            .Where(x => x.SessionId == sessionId)
            .WhereIF(input.BeforeSequence.HasValue, x => x.Sequence < input.BeforeSequence!.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(input.MessageType), x => x.MessageType == input.MessageType!.Trim().ToLowerInvariant())
            .OrderBy(x => x.Sequence, OrderByType.Desc)
            .Take(input.Limit + 1);
        var rows = await query.ToListAsync();
        var hasMore = rows.Count > input.Limit;
        if (hasMore) rows.RemoveAt(rows.Count - 1);
        var items = await FillMessageUsersAsync(rows);
        return new ChatMessageHistoryDto
        {
            Items = items,
            NextBeforeSequence = items.Count == 0 ? null : items[^1].Sequence,
            HasMore = hasMore
        };
    }

    public async Task<ChatMessageSyncDto> SyncMessagesAsync(Guid sessionId, ChatMessageSyncQuery input, Guid userId)
    {
        await EnsureMemberAsync(sessionId, userId);
        if (input.AfterSequence < 0) throw new UserFriendlyException("afterSequence 不能小于 0。");
        if (input.AfterChangeSequence.HasValue && input.AfterChangeSequence.Value < 0)
            throw new UserFriendlyException("afterChangeSequence 不能小于 0。");
        if (input.Limit is < 1 or > 100) throw new UserFriendlyException("limit 必须在 1 到 100 之间。");

        var cursor = input.AfterChangeSequence ?? input.AfterSequence;
        var rows = await db.Queryable<ChatMessage>()
            .Where(x => x.SessionId == sessionId && x.ChangeSequence > cursor)
            .OrderBy(x => x.ChangeSequence)
            .Take(input.Limit + 1)
            .ToListAsync();
        var hasMore = rows.Count > input.Limit;
        if (hasMore) rows.RemoveAt(rows.Count - 1);
        var items = await FillMessageUsersAsync(rows);
        var nextChangeSequence = items.Count == 0 ? cursor : items[^1].ChangeSequence;
        return new ChatMessageSyncDto
        {
            Items = items,
            NextSequence = nextChangeSequence,
            NextChangeSequence = nextChangeSequence,
            HasMore = hasMore
        };
    }

    public Task<ChatMessageDto> SendAsync(Guid sessionId, SendChatMessageInput input, Guid userId) =>
        SendCoreAsync(sessionId, input, userId, null);

    internal Task<ChatMessageDto> SendAiReplyAsync(ChatAiReplyJob job, string content) =>
        SendCoreAsync(job.SessionId, new() { Content = content, ReplyMessageId = job.SourceMessageId }, job.BotUserId, job);

    private async Task<ChatMessageDto> SendCoreAsync(Guid sessionId, SendChatMessageInput input, Guid userId, ChatAiReplyJob? aiReply)
    {
        await EnsureMemberAsync(sessionId, userId);
        ValidateMessage(input);

        var currentSession = await db.Queryable<ChatSession>().Where(x => x.Id == sessionId).FirstAsync();
        if (currentSession?.Type == ChatSessionTypes.Private)
        {
            var otherUserId = await db.Queryable<ChatMember>()
                .Where(x => x.SessionId == sessionId && x.UserId != userId)
                .Select(x => x.UserId)
                .FirstAsync();
            if (otherUserId != Guid.Empty && await IsBlockedBetweenAsync(userId, otherUserId))
            {
                throw new UserFriendlyException("双方存在拉黑关系，不能发送私聊消息。");
            }
        }

        if (input.ReplyMessageId.HasValue &&
            !await db.Queryable<ChatMessage>().AnyAsync(x => x.Id == input.ReplyMessageId.Value && x.SessionId == sessionId))
        {
            throw new UserFriendlyException("引用消息不存在。");
        }

        var message = new ChatMessage
        {
            IsAiGenerated = aiReply != null,
            AiModelCode = aiReply?.ModelCode,
            Id = IdGenerator.New(),
            SessionId = sessionId,
            SenderId = userId,
            MessageType = input.MessageType.Trim().ToLowerInvariant(),
            Content = input.Content?.Trim(),
            FileUrl = input.FileUrl?.Trim(),
            DurationSeconds = input.MessageType == ChatMessageTypes.Voice ? input.DurationSeconds : null,
            ReplyMessageId = input.ReplyMessageId,
            CreatedAt = DateTime.UtcNow
        };

        Guid? storageFileId = null;
        var aiReplyQueued = false;
        if (input.MessageType != ChatMessageTypes.Text && TryGetStorageFileId(message.FileUrl, out var parsedFileId))
        {
            var file = await storageService.GetFileAsync(parsedFileId);
            if (file.CreatedBy != userId)
            {
                throw new UserFriendlyException("只能发送自己上传的文件。");
            }
            storageFileId = parsedFileId;
        }

        await unitOfWork.BeginAsync();
        try
        {
            var sessionChanged = await db.Updateable<ChatSession>()
                .SetColumns(x => new ChatSession
                {
                    NextSequence = x.NextSequence + 1,
                    NextChangeSequence = x.NextChangeSequence + 1,
                    MessageCount = x.MessageCount + 1,
                    LastMessageId = message.Id,
                    LastMessageAt = message.CreatedAt,
                    UpdatedAt = message.CreatedAt
                })
                .Where(x => x.Id == sessionId)
                .ExecuteCommandAsync();
            if (sessionChanged == 0) throw new UserFriendlyException("会话不存在。");
            if (aiReply != null)
            {
                if (aiQueue == null) throw new InvalidOperationException("AI queue is not registered.");
                if (await db.Updateable<ChatAiUserProfile>().SetColumns(x => x.Revision == x.Revision)
                    .Where(x => x.UserId == aiReply.BotUserId && x.Enabled && x.Revision == aiReply.ProfileRevision).ExecuteCommandAsync() == 0)
                    throw new UserFriendlyException("AI角色配置已变化。");
                await aiQueue.ValidateAsync(aiReply);
                var now = DateTime.UtcNow;
                if (await db.Updateable<ChatAiReplyJob>().SetColumns(x => new ChatAiReplyJob { State = "done", ReplyMessageId = message.Id,
                    UpdatedAt = now, FailureCode = null, LeaseId = null, LeaseUntil = null })
                    .Where(x => x.SourceMessageId == aiReply.SourceMessageId && x.State == "running"
                        && x.LeaseId == aiReply.LeaseId && x.LeaseUntil > now).ExecuteCommandAsync() == 0)
                    throw new UserFriendlyException("AI回复任务已处理或租约失效。");
            }
            message.Sequence = await db.Queryable<ChatSession>()
                .Where(x => x.Id == sessionId)
                .Select(x => x.NextSequence)
                .FirstAsync();
            message.ChangeSequence = await db.Queryable<ChatSession>()
                .Where(x => x.Id == sessionId)
                .Select(x => x.NextChangeSequence)
                .FirstAsync();

            await db.Insertable(message).ExecuteCommandAsync();
            if (aiQueue != null && aiReply == null) aiReplyQueued = await aiQueue.EnqueueAsync(message);
            if (storageFileId.HasValue)
            {
                await storageService.AttachAsync(new AttachFileInput
                {
                    FileId = storageFileId.Value,
                    BizType = ChatMessageFileBizType,
                    BizId = sessionId,
                    BizSubId = message.Id,
                    DisplayName = input.Content
                }, userId);
            }
            await db.Updateable<ChatMember>()
                .SetColumns(x => new ChatMember { UnreadCount = x.UnreadCount + 1, IsHidden = false })
                .Where(x => x.SessionId == sessionId && x.UserId != userId)
                .ExecuteCommandAsync();
            await db.Updateable<ChatMember>()
                .SetColumns(x => new ChatMember
                {
                    LastReadMessageId = message.Id,
                    LastReadSequence = message.Sequence,
                    UnreadCount = 0
                })
                .Where(x => x.SessionId == sessionId && x.UserId == userId)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }

        var dto = (await FillMessageUsersAsync([message]))[0];
        var memberIds = await db.Queryable<ChatMember>()
            .Where(x => x.SessionId == sessionId)
            .Select(x => x.UserId)
            .ToListAsync();
        await PublishNotificationAsync(new ChatMessageSentEvent(dto, memberIds, aiReplyQueued), message.Id);
        return dto;
    }

    public async Task<ChatMessageDto> RecallAsync(Guid sessionId, Guid messageId, Guid userId)
    {
        await EnsureMemberAsync(sessionId, userId);
        var message = await db.Queryable<ChatMessage>()
            .Where(x => x.Id == messageId && x.SessionId == sessionId)
            .FirstAsync();
        if (message == null)
        {
            throw new UserFriendlyException("消息不存在。");
        }
        if (message.SenderId != userId)
        {
            throw new UserFriendlyException("只能撤回自己发送的消息。");
        }
        if (message.MessageType == ChatMessageTypes.Recalled)
        {
            var current = (await FillMessageUsersAsync([message]))[0];
            return current;
        }
        if (DateTime.UtcNow - message.CreatedAt > TimeSpan.FromMinutes(ChatLimits.MessageRecallMinutes))
        {
            throw new UserFriendlyException($"消息发送超过 {ChatLimits.MessageRecallMinutes} 分钟，不能撤回。");
        }

        Guid? relationId = null;
        if (TryGetStorageFileId(message.FileUrl, out var fileId))
        {
            relationId = (await storageService.GetRelationsAsync(ChatMessageFileBizType, sessionId, messageId))
                .FirstOrDefault(x => x.FileId == fileId)?.Id;
        }

        long recallChangeSequence = 0;
        await unitOfWork.BeginAsync();
        try
        {
            var sessionChanged = await db.Updateable<ChatSession>()
                .SetColumns(x => new ChatSession
                {
                    NextChangeSequence = x.NextChangeSequence + 1,
                    UpdatedAt = DateTime.UtcNow
                })
                .Where(x => x.Id == sessionId)
                .ExecuteCommandAsync();
            if (sessionChanged == 0) throw new UserFriendlyException("会话不存在。");
            recallChangeSequence = await db.Queryable<ChatSession>()
                .Where(x => x.Id == sessionId)
                .Select(x => x.NextChangeSequence)
                .FirstAsync();

            var changed = await db.Updateable<ChatMessage>()
                .SetColumns(x => new ChatMessage
                {
                    ChangeSequence = recallChangeSequence,
                    MessageType = ChatMessageTypes.Recalled,
                    Content = null,
                    FileUrl = null,
                    DurationSeconds = null,
                    ReplyMessageId = null
                })
                .Where(x => x.Id == messageId && x.SessionId == sessionId && x.MessageType != ChatMessageTypes.Recalled)
                .ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("消息已撤回。");
            if (relationId.HasValue)
            {
                await storageService.DetachAsync(relationId.Value);
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }

        message.MessageType = ChatMessageTypes.Recalled;
        message.ChangeSequence = recallChangeSequence;
        message.Content = null;
        message.FileUrl = null;
        message.DurationSeconds = null;
        message.ReplyMessageId = null;

        var dto = (await FillMessageUsersAsync([message]))[0];
        var memberIds = await db.Queryable<ChatMember>()
            .Where(x => x.SessionId == sessionId)
            .Select(x => x.UserId)
            .ToListAsync();
        await PublishNotificationAsync(new ChatMessageRecalledEvent(dto, memberIds), message.Id);
        return dto;
    }

    private async Task PublishNotificationAsync<TEvent>(TEvent eventData, Guid messageId) where TEvent : class
    {
        try
        {
            // SqlSugar事务已提交，不能再等待ABP工作单元的自动完成时机。
            await localEventBus.PublishAsync(eventData, onUnitOfWorkComplete: false);
        }
        catch (Exception exception)
        {
            logger.LogWarning("Committed chat event {EventType} for {MessageId} failed: {ErrorType}", typeof(TEvent).Name, messageId, exception.GetType().Name);
        }
    }

    public async Task<ChatAttachmentContent> OpenAttachmentAsync(Guid sessionId, Guid messageId, Guid userId)
    {
        await EnsureMemberAsync(sessionId, userId);
        var message = await db.Queryable<ChatMessage>()
            .Where(x => x.Id == messageId && x.SessionId == sessionId)
            .FirstAsync();
        if (message == null || !TryGetStorageFileId(message.FileUrl, out var fileId))
        {
            throw new UserFriendlyException("附件不存在。");
        }

        var relation = (await storageService.GetRelationsAsync(ChatMessageFileBizType, sessionId, messageId))
            .FirstOrDefault(x => x.FileId == fileId);
        if (relation?.File == null)
        {
            throw new UserFriendlyException("附件关联不存在。");
        }

        var file = await storageService.GetFileAsync(fileId);
        var stream = await storageService.OpenReadAsync(file);
        return new ChatAttachmentContent(
            stream,
            relation.File.ContentType ?? "application/octet-stream",
            relation.File.OriginalName);
    }

    public async Task MarkReadAsync(Guid sessionId, Guid messageId, Guid userId)
    {
        await EnsureMemberAsync(sessionId, userId);
        var message = await db.Queryable<ChatMessage>()
            .Where(x => x.Id == messageId && x.SessionId == sessionId)
            .FirstAsync();
        if (message == null) throw new UserFriendlyException("消息不存在。");

        await unitOfWork.BeginAsync();
        try
        {
            if (await db.Updateable<ChatMember>()
                    .SetColumns(x => new ChatMember { UnreadCount = x.UnreadCount })
                    .Where(x => x.SessionId == sessionId && x.UserId == userId)
                    .ExecuteCommandAsync() == 0)
                throw new UserFriendlyException("你不是该会话成员。");
            var member = await db.Queryable<ChatMember>()
                .Where(x => x.SessionId == sessionId && x.UserId == userId)
                .FirstAsync();
            if (message.Sequence <= member.LastReadSequence)
            {
                await unitOfWork.CommitAsync();
                return;
            }

            var unreadCount = await db.Queryable<ChatMessage>()
                .CountAsync(x => x.SessionId == sessionId && x.Sequence > message.Sequence && x.SenderId != userId);
            await db.Updateable<ChatMember>()
                .SetColumns(x => new ChatMember
                {
                    LastReadMessageId = messageId,
                    LastReadSequence = message.Sequence,
                    UnreadCount = unreadCount
                })
                .Where(x => x.SessionId == sessionId && x.UserId == userId)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task LeaveAsync(Guid sessionId, Guid userId)
    {
        var session = await GetSessionAsync(sessionId);
        if (session.Type == ChatSessionTypes.Private)
        {
            throw new UserFriendlyException("私聊不支持退出。");
        }
        if (session.OwnerId == userId)
        {
            throw new UserFriendlyException("群主/聊天室创建人不能直接退出，请先转移所有者或删除会话。");
        }
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<ChatMember>().Where(x => x.SessionId == sessionId && x.UserId == userId).ExecuteCommandAsync();
            await db.Updateable<ChatSession>()
                .SetColumns(x => x.MemberCount == x.MemberCount - 1)
                .Where(x => x.Id == sessionId)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task<Guid> CreateMultiUserSessionAsync(
        string type,
        string name,
        string? avatar,
        string? description,
        bool isPublic,
        string? bizType,
        Guid? bizId,
        List<Guid> memberIds,
        Guid userId)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new UserFriendlyException("名称不能为空。");
        }
        if (name.Trim().Length > 100)
        {
            throw new UserFriendlyException("名称最多 100 个字符。");
        }
        if (!string.IsNullOrWhiteSpace(avatar) && avatar.Trim().Length > 500)
        {
            throw new UserFriendlyException("头像地址最多 500 个字符。");
        }

        var normalizedBizType = string.IsNullOrWhiteSpace(bizType) ? null : bizType.Trim().ToLowerInvariant();
        if ((normalizedBizType == null) != !bizId.HasValue)
        {
            throw new UserFriendlyException("业务类型和业务 ID 必须同时提供。");
        }

        var ids = memberIds.Where(x => x != Guid.Empty).Append(userId).Distinct().ToList();
        if (ids.Count > 200)
        {
            throw new UserFriendlyException("第一版单个群聊/聊天室最多 200 人。");
        }
        var validCount = await db.Queryable<SUser>().CountAsync(x => ids.Contains(x.Id) && x.State == 1);
        if (validCount != ids.Count)
        {
            throw new UserFriendlyException("成员中存在无效用户。");
        }

        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new ChatSession
            {
                Id = id,
                Type = type,
                Name = name.Trim(),
                Avatar = avatar?.Trim(),
                Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim(),
                IsPublic = type == ChatSessionTypes.Room && isPublic,
                BizType = type == ChatSessionTypes.Room ? normalizedBizType : null,
                BizId = type == ChatSessionTypes.Room ? bizId : null,
                OwnerId = userId,
                MemberCount = ids.Count,
                CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Insertable(ids.Select(memberId => new ChatMember
            {
                SessionId = id,
                UserId = memberId,
                Role = memberId == userId ? "owner" : "member",
                JoinedAt = now
            }).ToList()).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task<ChatSession> GetSessionAsync(Guid sessionId)
    {
        return await db.Queryable<ChatSession>().Where(x => x.Id == sessionId).FirstAsync()
            ?? throw new UserFriendlyException("会话不存在。");
    }

    private async Task EnsureMemberAsync(Guid sessionId, Guid userId)
    {
        if (!await db.Queryable<ChatMember>().AnyAsync(x => x.SessionId == sessionId && x.UserId == userId))
        {
            throw new UserFriendlyException("你不是该会话成员。");
        }
    }

    private static Task EnsureOwnerAsync(ChatSession session, Guid userId)
    {
        if (session.OwnerId != userId)
        {
            throw new UserFriendlyException("只有会话所有者可以执行该操作。");
        }
        return Task.CompletedTask;
    }

    private static string BuildPrivateKey(Guid a, Guid b)
    {
        var left = a.ToString("N");
        var right = b.ToString("N");
        return string.CompareOrdinal(left, right) < 0 ? $"{left}:{right}" : $"{right}:{left}";
    }

    private Task<bool> IsBlockedBetweenAsync(Guid userId, Guid otherUserId) => db.Queryable<SocialBlock>().AnyAsync(x =>
        (x.UserId == userId && x.BlockedUserId == otherUserId) ||
        (x.UserId == otherUserId && x.BlockedUserId == userId));

    private static void ValidateMessage(SendChatMessageInput input)
    {
        input.MessageType = input.MessageType.Trim().ToLowerInvariant();
        if (input.MessageType is not ChatMessageTypes.Text and not ChatMessageTypes.Image and not ChatMessageTypes.File and not ChatMessageTypes.Voice)
        {
            throw new UserFriendlyException("不支持的消息类型。");
        }
        if (input.MessageType == ChatMessageTypes.Text && string.IsNullOrWhiteSpace(input.Content))
        {
            throw new UserFriendlyException("文本消息不能为空。");
        }
        if (input.MessageType != ChatMessageTypes.Text && string.IsNullOrWhiteSpace(input.FileUrl))
        {
            throw new UserFriendlyException("图片/文件/语音消息必须提供文件地址。");
        }
        if (input.MessageType == ChatMessageTypes.Voice && (!input.DurationSeconds.HasValue || input.DurationSeconds.Value <= 0))
        {
            throw new UserFriendlyException("语音消息必须提供有效时长。");
        }
    }

    private async Task<List<ChatMessageDto>> FillMessageUsersAsync(List<ChatMessage> rows)
    {
        if (rows.Count == 0) return [];

        var replyIds = rows.Where(x => x.ReplyMessageId.HasValue)
            .Select(x => x.ReplyMessageId!.Value)
            .Distinct()
            .ToList();
        var sessionIds = rows.Select(x => x.SessionId).Distinct().ToList();
        var replies = replyIds.Count == 0
            ? []
            : await db.Queryable<ChatMessage>()
                .Where(x => replyIds.Contains(x.Id) && sessionIds.Contains(x.SessionId))
                .ToListAsync();
        var replyMap = replies.ToDictionary(x => x.Id);
        var userIds = rows.Select(x => x.SenderId)
            .Concat(replies.Select(x => x.SenderId))
            .Distinct()
            .ToList();
        var users = await GetUsersAsync(userIds);
        return rows.Select(x =>
        {
            var user = users.GetValueOrDefault(x.SenderId);
            var dto = ToMessageDto(x, user.Name, user.Avatar);
            if (!x.ReplyMessageId.HasValue || !replyMap.TryGetValue(x.ReplyMessageId.Value, out var reply) ||
                reply.SessionId != x.SessionId)
                return dto;

            dto.ReplySenderName = users.GetValueOrDefault(reply.SenderId).Name;
            dto.ReplyMessageType = reply.MessageType;
            dto.ReplyIsRecalled = reply.MessageType == ChatMessageTypes.Recalled;
            dto.ReplyContent = reply.MessageType == ChatMessageTypes.Text ? reply.Content : null;
            return dto;
        }).ToList();
    }

    private async Task<List<ChatMemberDto>> FillMemberUsersAsync(List<ChatMember> rows)
    {
        var users = await GetUsersAsync(rows.Select(x => x.UserId).Distinct().ToList());
        return rows.Select(x => new ChatMemberDto
        {
            UserId = x.UserId,
            Name = users.GetValueOrDefault(x.UserId).Name,
            Avatar = users.GetValueOrDefault(x.UserId).Avatar,
            Role = x.Role,
            Nickname = x.Nickname,
            IsOnline = presence.IsUserOnline(x.UserId),
            JoinedAt = x.JoinedAt
        }).ToList();
    }

    private async Task<Dictionary<Guid, (string? Name, string? Avatar)>> GetUsersAsync(List<Guid> userIds)
    {
        if (userIds.Count == 0)
        {
            return [];
        }
        var rows = await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => userIds.Contains(user.Id))
            .Select((user, info) => new
            {
                user.Id,
                Name = info.Nickname ?? info.Name ?? user.Account,
                info.Avatar
            }).ToListAsync();
        return rows.ToDictionary(x => x.Id, x => (Name: (string?)x.Name, Avatar: x.Avatar));
    }

    private static ChatMessageDto ToMessageDto(ChatMessage message, string? senderName, string? senderAvatar) => new()
    {
        IsAiGenerated = message.IsAiGenerated,
        AiModelCode = message.AiModelCode,
        Id = message.Id,
        SessionId = message.SessionId,
        SenderId = message.SenderId,
        Sequence = message.Sequence,
        ChangeSequence = message.ChangeSequence,
        SenderName = senderName,
        SenderAvatar = senderAvatar,
        MessageType = message.MessageType,
        Content = message.Content,
        FileUrl = TryGetStorageFileId(message.FileUrl, out _)
            ? $"/api/v1/chat/sessions/{message.SessionId}/messages/{message.Id}/file"
            : message.FileUrl,
        DurationSeconds = message.DurationSeconds,
        ReplyMessageId = message.ReplyMessageId,
        CreatedAt = message.CreatedAt
    };

    private static bool TryGetStorageFileId(string? fileUrl, out Guid fileId)
    {
        fileId = Guid.Empty;
        if (string.IsNullOrWhiteSpace(fileUrl)) return false;

        const string prefix = "/api/v1/storage/files/";
        const string suffix = "/content";
        if (!fileUrl.StartsWith(prefix, StringComparison.OrdinalIgnoreCase) ||
            !fileUrl.EndsWith(suffix, StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        var value = fileUrl[prefix.Length..^suffix.Length];
        return Guid.TryParse(value, out fileId);
    }
}

public sealed record ChatAttachmentContent(Stream Stream, string ContentType, string FileName);
