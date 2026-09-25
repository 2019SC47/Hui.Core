using Hui.Core.Paging;

namespace Hui.Core.Social.Admin;

public sealed class SocialAdminFriendQuery : PageRequest
{
    public Guid? UserId { get; set; }
}

public sealed class SocialAdminFriendDto
{
    public Guid UserId { get; set; }
    public Guid FriendId { get; set; }
    public string? UserName { get; set; }
    public string? FriendName { get; set; }
    public string? Remark { get; set; }
    public Guid? GroupId { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class SocialAdminRequestQuery : PageRequest
{
    public short? Status { get; set; }
    public Guid? UserId { get; set; }
}

public sealed class SocialAdminRequestDto
{
    public Guid Id { get; set; }
    public Guid FromUserId { get; set; }
    public Guid ToUserId { get; set; }
    public string? FromUserName { get; set; }
    public string? ToUserName { get; set; }
    public string? Message { get; set; }
    public short Status { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? HandledAt { get; set; }
}
