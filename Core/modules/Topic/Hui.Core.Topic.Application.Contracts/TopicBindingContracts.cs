namespace Hui.Core.Topic;

// Topic 绑定只能由源业务在完成自身权限/状态校验后调用，不提供万能公开 attach API。
public interface ITopicBindingService
{
    Task SetBindingsAsync(
        string targetType,
        Guid targetId,
        IReadOnlyCollection<Guid> topicIds,
        Guid userId);

    Task<IReadOnlyList<TopicDto>> GetTopicsAsync(
        string targetType,
        Guid targetId,
        Guid? viewerUserId = null);
}
