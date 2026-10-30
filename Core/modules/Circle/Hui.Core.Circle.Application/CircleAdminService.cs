using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Circle;

public sealed class CircleAdminService(ICircleMaintenanceService maintenanceService) : ITransientDependency
{
    public Task RecountAsync(Guid circleId, CircleRecountInput input, Guid operatorUserId) =>
        maintenanceService.RecountAsync(circleId, operatorUserId, NormalizeReason(input.Reason));

    private static string NormalizeReason(string reason)
    {
        reason = reason?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(reason)) throw new UserFriendlyException("治理原因不能为空。");
        if (reason.Length > 500) throw new UserFriendlyException("治理原因不能超过 500 个字符。");
        return reason;
    }
}
