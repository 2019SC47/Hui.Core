using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.Game.Admin;

public sealed class GameAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public string? Platform { get; set; }
    public bool? Enabled { get; set; }
}

public class GameAdminDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string? Cover { get; set; }
    public string? Banner { get; set; }
    public string? Developer { get; set; }
    public string? Publisher { get; set; }
    public DateOnly? ReleaseDate { get; set; }
    public decimal Score { get; set; }
    public bool Enabled { get; set; }
    public int FollowCount { get; set; }
    public DateTime? LastSyncedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public List<GamePlatformAdminDto> Platforms { get; set; } = [];
}

public sealed class GameAdminDetailDto : GameAdminDto
{
    public string? Description { get; set; }
    public string? OfficialUrl { get; set; }
    public GameCommunityAdminDto? Community { get; set; }
}

public sealed class GamePlatformAdminDto
{
    public string Platform { get; set; } = string.Empty;
    public string ExternalId { get; set; } = string.Empty;
    public string? Url { get; set; }
    public DateTime? ExternalUpdatedAt { get; set; }
    public long? PriceChangeNumber { get; set; }
    public DateTime? SyncedAt { get; set; }
}

public sealed class GameCommunityAdminDto
{
    public Guid? ForumBoardId { get; set; }
    public Guid? ChatSessionId { get; set; }
}

public sealed class SaveGameAdminInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(256)] public string Name { get; set; } = string.Empty;
    [StringLength(256)] public string? NameEn { get; set; }
    [StringLength(1024)] public string? Cover { get; set; }
    [StringLength(1024)] public string? Banner { get; set; }
    public string? Description { get; set; }
    [StringLength(256)] public string? Developer { get; set; }
    [StringLength(256)] public string? Publisher { get; set; }
    public DateOnly? ReleaseDate { get; set; }
    [StringLength(1024)] public string? OfficialUrl { get; set; }
    public decimal Score { get; set; }
    public bool Enabled { get; set; } = true;
    public Guid? ForumBoardId { get; set; }
    public Guid? ChatSessionId { get; set; }
    public List<SaveGamePlatformInput>? Platforms { get; set; }
}

public sealed class SaveGamePlatformInput
{
    [Required, StringLength(32)] public string Platform { get; set; } = string.Empty;
    [Required, StringLength(64)] public string ExternalId { get; set; } = string.Empty;
    [StringLength(1024)] public string? Url { get; set; }
}
