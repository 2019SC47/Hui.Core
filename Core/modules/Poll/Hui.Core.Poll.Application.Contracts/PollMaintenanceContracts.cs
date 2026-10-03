namespace Hui.Core.Poll;

public interface IPollMaintenanceService
{
    Task RecountAsync(Guid pollId, Guid operatorUserId, string reason);
}
