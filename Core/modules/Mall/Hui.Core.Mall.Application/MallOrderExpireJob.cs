using Hui.Core.Job;
using Hui.Core.Mall.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;

namespace Hui.Core.Mall;

public sealed class MallOrderExpireJob(ISqlSugarClient db, IUnitOfWork unitOfWork) : ScheduledJobBase
{
    public override async Task ExecuteAsync(ScheduledJobContext context, CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        var orderIds = await db.Queryable<MallOrder>()
            .Where(x => x.ExpireAt.HasValue && x.ExpireAt <= now &&
                        ((x.OrderStatus == MallOrderStatuses.PendingPayment && x.PaymentStatus == MallPaymentStatuses.Unpaid) ||
                         (x.OrderStatus == MallOrderStatuses.PendingFinalPayment && x.PaymentStatus == MallPaymentStatuses.Partial)))
            .OrderBy(x => x.ExpireAt)
            .Select(x => x.Id)
            .Take(200)
            .ToListAsync(cancellationToken);
        if (orderIds.Count == 0) return;

        await unitOfWork.BeginAsync();
        try
        {
            var affected = await db.Updateable<MallOrder>()
                .SetColumns(x => new MallOrder { OrderStatus = MallOrderStatuses.Canceled, CanceledAt = now })
                .Where(x => orderIds.Contains(x.Id) &&
                            x.ExpireAt.HasValue && x.ExpireAt <= now &&
                            ((x.OrderStatus == MallOrderStatuses.PendingPayment && x.PaymentStatus == MallPaymentStatuses.Unpaid) ||
                             (x.OrderStatus == MallOrderStatuses.PendingFinalPayment && x.PaymentStatus == MallPaymentStatuses.Partial)))
                .ExecuteCommandAsync(cancellationToken);
            if (affected == 0)
            {
                await unitOfWork.CommitAsync();
                return;
            }

            var canceledIds = await db.Queryable<MallOrder>()
                .Where(x => orderIds.Contains(x.Id) &&
                            x.OrderStatus == MallOrderStatuses.Canceled &&
                            x.CanceledAt == now)
                .Select(x => x.Id)
                .ToListAsync(cancellationToken);
            var items = await db.Queryable<MallOrderItem>()
                .Where(x => canceledIds.Contains(x.OrderId))
                .ToListAsync(cancellationToken);
            var quantityMap = items.GroupBy(x => x.SkuId)
                .ToDictionary(x => x.Key, x => x.Sum(v => v.Quantity));
            if (quantityMap.Count > 0)
            {
                var released = await MallStockCommands.ReleaseAsync(db, quantityMap);
                if (released != quantityMap.Count)
                    throw new InvalidOperationException("商城超时订单锁定库存状态异常。");
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}
