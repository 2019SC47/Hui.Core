using Hui.Core.Identifiers;
using Hui.Core.Topic.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Topic;

public sealed class TopicMaintenanceService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork) : ITopicMaintenanceService, ITransientDependency
{
    public async Task RecountAsync(Guid topicId, Guid operatorUserId, string reason)
    {
        reason = NormalizeReason(reason);
        await unitOfWork.BeginAsync();
        try
        {
            var locked = await db.Ado.SqlQueryAsync<Guid>(
                "select id from topic where id = @topicId for update",
                new SugarParameter("@topicId", topicId));
            if (locked.Count == 0) throw new UserFriendlyException("Topic 不存在。");
            var topic = await db.Queryable<TopicInfo>().Where(x => x.Id == topicId).FirstAsync();
            var beforeFollowerCount = topic.FollowerCount;
            var beforeContentCount = topic.ContentCount;

            var afterFollowerCount = (long)await db.Queryable<TopicFollow>()
                .Where(x => x.TopicId == topicId)
                .CountAsync();
            var afterContentCount = (long)await db.Queryable<TopicBinding>()
                .Where(x => x.TopicId == topicId)
                .CountAsync();

            await db.Updateable<TopicInfo>()
                .SetColumns(x => new TopicInfo
                {
                    FollowerCount = afterFollowerCount,
                    ContentCount = afterContentCount,
                    UpdatedAt = DateTime.UtcNow
                })
                .Where(x => x.Id == topicId)
                .ExecuteCommandAsync();

            await db.Insertable(new TopicGovernanceAudit
            {
                Id = IdGenerator.New(),
                TopicId = topicId,
                Action = TopicGovernanceActions.Recount,
                Reason = reason,
                OperatorUserId = operatorUserId,
                BeforeFollowerCount = beforeFollowerCount,
                AfterFollowerCount = afterFollowerCount,
                BeforeContentCount = beforeContentCount,
                AfterContentCount = afterContentCount,
                CreatedAt = DateTime.UtcNow
            }).ExecuteCommandAsync();

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private static string NormalizeReason(string reason)
    {
        reason = reason?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(reason)) throw new UserFriendlyException("治理原因不能为空。");
        if (reason.Length > 500) throw new UserFriendlyException("治理原因不能超过 500 个字符。");
        return reason;
    }
}
