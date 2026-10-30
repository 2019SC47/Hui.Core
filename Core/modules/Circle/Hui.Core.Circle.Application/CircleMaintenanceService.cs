using Hui.Core.Circle.Entities;
using Hui.Core.Identifiers;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Circle;

public sealed class CircleMaintenanceService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork) : ICircleMaintenanceService, ITransientDependency
{
    public async Task RecountAsync(Guid circleId, Guid operatorUserId, string reason)
    {
        reason = NormalizeReason(reason);
        await unitOfWork.BeginAsync();
        try
        {
            var locked = await db.Ado.SqlQueryAsync<Guid>(
                "select id from circle where id = @circleId for update",
                new SugarParameter("@circleId", circleId));
            if (locked.Count == 0) throw new UserFriendlyException("Circle 不存在。");
            var circle = await db.Queryable<CircleInfo>().Where(x => x.Id == circleId).FirstAsync();
            var beforeMemberCount = circle.MemberCount;

            var afterMemberCount = await db.Queryable<CircleMember>()
                .Where(x => x.CircleId == circleId && x.Status == CircleMemberStatuses.Active)
                .CountAsync();

            await db.Updateable<CircleInfo>()
                .SetColumns(x => new CircleInfo { MemberCount = afterMemberCount, UpdatedAt = DateTime.UtcNow })
                .Where(x => x.Id == circleId)
                .ExecuteCommandAsync();

            await db.Insertable(new CircleGovernanceAudit
            {
                Id = IdGenerator.New(),
                CircleId = circleId,
                Action = CircleGovernanceActions.Recount,
                Reason = reason,
                OperatorUserId = operatorUserId,
                BeforeMemberCount = beforeMemberCount,
                AfterMemberCount = afterMemberCount,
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
