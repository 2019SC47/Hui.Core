namespace Hui.Core.Topic;

// Topic 绑定只能由源业务在完成自身权限/状态校验后调用，不提供万能公开 attach API。
// 写操作参与调用方事务；源业务负责把自身保存/删除与 Topic 绑定放在同一事务内。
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
