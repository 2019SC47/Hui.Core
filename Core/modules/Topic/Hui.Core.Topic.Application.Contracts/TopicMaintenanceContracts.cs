namespace Hui.Core.Topic;

public interface ITopicMaintenanceService
{
    Task RecountAsync(Guid topicId, Guid operatorUserId, string reason);
}
