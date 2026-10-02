using Hui.Core.Paging;

namespace Hui.Core.Social.Friends;

public sealed class SocialUserQuery : PageRequest
{
    public string? Keyword { get; set; }
}

public class SocialUserDto
{
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Nickname { get; set; }
    public string? Avatar { get; set; }
    public bool IsFriend { get; set; }
    public bool HasPendingRequestFromMe { get; set; }
    public bool HasPendingRequestToMe { get; set; }

    public bool IsFollowing { get; set; }
    public bool IsFollowedBy { get; set; }
}

public sealed class FollowUserDto
{
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Nickname { get; set; }
    public string? Avatar { get; set; }
    public DateTime FollowedAt { get; set; }
    public bool? IsFollowing { get; set; }
    public bool? IsFollowedBy { get; set; }
}

public sealed class FollowUserQuery : PageRequest
{
}

public sealed class FriendPageQuery : PageRequest
{
    public Guid? GroupId { get; set; }
    public bool Ungrouped { get; set; }
}

public sealed class BlockPageQuery : PageRequest
{
}

public sealed class FriendStateDto
{
    public Guid UserId { get; set; }
    public bool IsFriend { get; set; }
    public Guid? PendingRequestId { get; set; }
    public bool HasPendingRequestFromMe { get; set; }
    public bool HasPendingRequestToMe { get; set; }

}

public sealed class FollowStatsDto
{
    public Guid UserId { get; set; }
    public int FollowingCount { get; set; }
    public int FollowerCount { get; set; }
}

public sealed class FollowStateDto
{
    public Guid UserId { get; set; }
    public bool IsFollowing { get; set; }
    public bool IsFollowedBy { get; set; }
}

public sealed class FriendDto : SocialUserDto
{
    public string? Remark { get; set; }
    public Guid? GroupId { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class FriendRequestDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Nickname { get; set; }
    public string? Avatar { get; set; }
    public string? Message { get; set; }
    public short Status { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? HandledAt { get; set; }
}

public sealed class SendFriendRequestInput
{
    public Guid ToUserId { get; set; }
    public string? Message { get; set; }
}

public sealed class UpdateFriendInput
{
    public string? Remark { get; set; }
    public Guid? GroupId { get; set; }
}

public sealed class ContactGroupDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
    public int FriendCount { get; set; }
}

public sealed class ContactGroupSummaryDto
{
    public int UngroupedCount { get; set; }
    public List<ContactGroupDto> Groups { get; set; } = [];
}

public sealed class SaveContactGroupInput
{
    public Guid? Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int? Sort { get; set; }
}

public sealed class BlockedUserDto
{
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string? Nickname { get; set; }
    public string? Avatar { get; set; }
    public DateTime CreatedAt { get; set; }
}
