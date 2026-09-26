using Hui.Core.Job;
using SqlSugar;

namespace Hui.Core.Mall;

public sealed class MallOrderExpireJob(ISqlSugarClient db, IUnitOfWork unitOfWork) : ScheduledJobBase
{
    public override async Task ExecuteAsync(ScheduledJobContext context, CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        var orders = await db.Queryable<MallOrder>()
            .Where(x => x.OrderStatus == MallOrderStatuses.PendingPayment &&
                        x.PaymentStatus == MallPaymentStatuses.Unpaid &&
                        x.ExpireAt.HasValue && x.ExpireAt <= now)
            .OrderBy(x => x.ExpireAt)
            .Take(200)
            .ToListAsync(cancellationToken);

        foreach (var order in orders)
        {
            await CancelExpiredOrderAsync(order, now, cancellationToken);
        }
    }

    private async Task CancelExpiredOrderAsync(MallOrder order, DateTime now, CancellationToken cancellationToken)
    {
        var items = await db.Queryable<MallOrderItem>()
            .Where(x => x.OrderId == order.Id)
            .ToListAsync(cancellationToken);
        if (items.Count == 0) return;

        await unitOfWork.BeginAsync();
        try
        {
            var affected = await db.Updateable<MallOrder>()
                .SetColumns(x => new MallOrder { OrderStatus = MallOrderStatuses.Canceled, CanceledAt = now })
                .Where(x => x.Id == order.Id &&
                            x.OrderStatus == MallOrderStatuses.PendingPayment &&
                            x.PaymentStatus == MallPaymentStatuses.Unpaid &&
                            x.ExpireAt.HasValue && x.ExpireAt <= now)
                .ExecuteCommandAsync(cancellationToken);
            if (affected == 0)
            {
                await unitOfWork.RollbackAsync();
                return;
            }

            foreach (var item in items)
            {
                var stockAffected = await db.Updateable<MallSku>()
                    .SetColumns(x => new MallSku { LockedStock = x.LockedStock - item.Quantity })
                    .Where(x => x.Id == item.SkuId && x.LockedStock >= item.Quantity)
                    .ExecuteCommandAsync(cancellationToken);
                if (stockAffected == 0) throw new InvalidOperationException($"订单 {order.OrderNo} 的锁定库存状态异常。");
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
