using Hui.Core.Content;
using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using Hui.Core.System.Notifications;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Mentions;

public sealed class MentionService(
    ISqlSugarClient db,
    NotificationService notificationService) : ITransientDependency
{
    private const int MaxMentionsPerContent = 20;
    private const int MaxDisplayTextLength = 100;

    public async Task ReplaceAsync(
        string sourceType,
        Guid sourceId,
        string rootBizType,
        Guid rootBizId,
        Guid actorUserId,
        string content,
        IReadOnlyCollection<MentionInput>? mentions,
        string notificationTitle,
        Func<Guid, Task<bool>>? canViewAsync = null)
    {
        var normalized = await NormalizeAsync(content, mentions, actorUserId, canViewAsync);
        var existingUserIds = await db.Queryable<SContentMention>()
            .Where(x => x.SourceType == sourceType && x.SourceId == sourceId)
            .Select(x => x.MentionedUserId)
            .ToListAsync();

        await db.Deleteable<SContentMention>()
            .Where(x => x.SourceType == sourceType && x.SourceId == sourceId)
            .ExecuteCommandAsync();

        if (normalized.Count > 0)
        {
            var now = DateTime.UtcNow;
            await db.Insertable(normalized.Select(x => new SContentMention
            {
                Id = IdGenerator.New(),
                SourceType = sourceType,
                SourceId = sourceId,
                RootBizType = rootBizType,
                RootBizId = rootBizId,
                ActorUserId = actorUserId,
                MentionedUserId = x.UserId,
                StartIndex = x.StartIndex,
                TextLength = x.Length,
                DisplayText = x.DisplayText,
                CreatedAt = now
            }).ToList()).ExecuteCommandAsync();
        }

        var oldSet = existingUserIds.ToHashSet();
        var newMentionUserIds = normalized
            .Select(x => x.UserId)
            .Where(x => x != actorUserId && !oldSet.Contains(x))
            .Distinct()
            .ToList();
        if (newMentionUserIds.Count == 0) return;

        var summary = content.Length <= 200 ? content : content[..200];
        await notificationService.CreateManyAsync(newMentionUserIds.Select(userId => new CreateNotificationInput
        {
            UserId = userId,
            ActorUserId = actorUserId,
            Type = NotificationTypes.Mention,
            Title = notificationTitle,
            Content = summary,
            BizType = rootBizType,
            BizId = rootBizId
        }).ToList());
    }

    public async Task<Dictionary<Guid, List<MentionDto>>> GetBySourcesAsync(
        string sourceType,
        IReadOnlyCollection<Guid> sourceIds)
    {
        if (sourceIds.Count == 0) return [];
        var ids = sourceIds.Distinct().ToList();
        var rows = await db.Queryable<SContentMention>()
            .Where(x => x.SourceType == sourceType && ids.Contains(x.SourceId))
            .OrderBy(x => x.StartIndex)
            .ToListAsync();
        return rows
            .GroupBy(x => x.SourceId)
            .ToDictionary(
                x => x.Key,
                x => x.Select(row => new MentionDto
                {
                    UserId = row.MentionedUserId,
                    StartIndex = row.StartIndex,
                    Length = row.TextLength,
                    DisplayText = row.DisplayText
                }).ToList());
    }

    public async Task DeleteBySourcesAsync(string sourceType, IReadOnlyCollection<Guid> sourceIds)
    {
        if (sourceIds.Count == 0) return;
        var ids = sourceIds.Distinct().ToList();
        await db.Deleteable<SContentMention>()
            .Where(x => x.SourceType == sourceType && ids.Contains(x.SourceId))
            .ExecuteCommandAsync();
    }

    private async Task<List<MentionDto>> NormalizeAsync(
        string content,
        IReadOnlyCollection<MentionInput>? mentions,
        Guid actorUserId,
        Func<Guid, Task<bool>>? canViewAsync)
    {
        if (mentions == null || mentions.Count == 0) return [];
        if (mentions.Count > MaxMentionsPerContent)
            throw new UserFriendlyException($"单条内容最多 @ {MaxMentionsPerContent} 个位置。");

        var normalized = new List<MentionDto>(mentions.Count);
        var previousEnd = -1;
        foreach (var item in mentions.OrderBy(x => x.StartIndex))
        {
            var displayText = item.DisplayText.Trim();
            if (item.UserId == Guid.Empty || string.IsNullOrWhiteSpace(displayText))
                throw new UserFriendlyException("@ 用户参数无效。");
            if (displayText.Length > MaxDisplayTextLength)
                throw new UserFriendlyException("@ 用户显示名过长。");

            var token = "@" + displayText;
            if (item.StartIndex < 0 || item.StartIndex + token.Length > content.Length ||
                !string.Equals(content.Substring(item.StartIndex, token.Length), token, StringComparison.Ordinal))
                throw new UserFriendlyException("@ 用户位置与正文不一致，请重新选择用户。");
            if (item.StartIndex < previousEnd)
                throw new UserFriendlyException("@ 用户位置存在重叠。");

            normalized.Add(new MentionDto
            {
                UserId = item.UserId,
                StartIndex = item.StartIndex,
                Length = token.Length,
                DisplayText = displayText
            });
            previousEnd = item.StartIndex + token.Length;
        }

        var userIds = normalized.Select(x => x.UserId).Distinct().ToList();
        var activeUserIds = await db.Queryable<SUser>()
            .Where(x => userIds.Contains(x.Id) && x.State == 1)
            .Select(x => x.Id)
            .ToListAsync();
        if (activeUserIds.Count != userIds.Count)
            throw new UserFriendlyException("@ 的用户不存在或已停用。");

        if (canViewAsync != null)
        {
            foreach (var userId in userIds.Where(x => x != actorUserId))
            {
                if (!await canViewAsync(userId))
                    throw new UserFriendlyException("不能 @ 无权查看当前内容的用户。");
            }
        }
        return normalized;
    }
}
