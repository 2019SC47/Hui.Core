namespace Hui.Core.Circle;

public interface ICircleMaintenanceService
{
    Task RecountAsync(Guid circleId, Guid operatorUserId, string reason);
}
