using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.System.Notifications;

public sealed class NotificationQuery : PageRequest
{
    public bool? IsRead { get; set; }
    public string? Type { get; set; }
}

public sealed class AdminNotificationQuery : PageRequest
{
    public Guid? UserId { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
    public string? Keyword { get; set; }
}

public sealed class AdminNotificationDto
{
    public Guid Id { get; set; }
    public Guid? UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public bool IsBroadcast { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Content { get; set; }
    public bool IsRead { get; set; }
    public DateTime? ReadAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class NotificationDto
{
    public Guid Id { get; set; }
    public bool IsBroadcast { get; set; }
    public Guid? ActorUserId { get; set; }
    public string? ActorNickname { get; set; }
    public string? ActorAvatar { get; set; }
    public string Type { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Content { get; set; }
    public string? BizType { get; set; }
    public Guid? BizId { get; set; }
    public bool IsRead { get; set; }
    public DateTime? ReadAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class NotificationUnreadSummaryDto
{
    public int Total { get; set; }
    public Dictionary<string, int> ByType { get; set; } = [];
}

public sealed class CreateNotificationInput
{
    public Guid UserId { get; set; }
    public Guid? ActorUserId { get; set; }
    public string Type { get; set; } = NotificationTypes.System;
    public string Title { get; set; } = string.Empty;
    public string? Content { get; set; }
    public string? BizType { get; set; }
    public Guid? BizId { get; set; }
}

public sealed class CreateNotificationBroadcastInput
{
    public Guid? ActorUserId { get; set; }
    public string Type { get; set; } = NotificationTypes.System;
    public string Title { get; set; } = string.Empty;
    public string? Content { get; set; }
    public string? BizType { get; set; }
    public Guid? BizId { get; set; }
    public List<CreateNotificationBroadcastTargetInput> Targets { get; set; } = [];
}

public sealed class CreateNotificationBroadcastTargetInput
{
    public string TargetType { get; set; } = string.Empty;
    public Guid? TargetId { get; set; }
}

public sealed class SendSystemNotificationInput
{
    public Guid? UserId { get; set; }

    [Required]
    [StringLength(200)]
    public string Title { get; set; } = string.Empty;

    [StringLength(500)]
    public string? Content { get; set; }
}
