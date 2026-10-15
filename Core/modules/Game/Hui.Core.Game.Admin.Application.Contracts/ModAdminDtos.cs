using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.Game.Admin;

public class ModAdminItemDto
{
    public Guid Id { get; set; }
    public Guid GameId { get; set; }
    public string GameName { get; set; } = string.Empty;
    public Guid AuthorId { get; set; }
    public string AuthorName { get; set; } = string.Empty;
    public string ModIdentifier { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Cover { get; set; }
    public string Category { get; set; } = string.Empty;
    public string License { get; set; } = string.Empty;
    public int ApiVersion { get; set; }
    public short Status { get; set; }
    public int DownloadCount { get; set; }
    public int SubscriptionCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public class ModAdminDetailDto : ModAdminItemDto
{
    public string? Summary { get; set; }
    public string? Description { get; set; }
    public string? Tags { get; set; }
    public List<ModAdminVersionDto> Versions { get; set; } = [];
    public List<ModAdminAuditDto> Audits { get; set; } = [];
}

public class ModAdminVersionDto
{
    public Guid Id { get; set; }
    public Guid ModId { get; set; }
    public string VersionStr { get; set; } = string.Empty;
    public int VersionCode { get; set; }
    public string? GameVersionRange { get; set; }
    public Guid StorageFileId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public long FileSize { get; set; }
    public string? Changelog { get; set; }
    public short Status { get; set; }
    public string DownloadUrl { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public class ModAdminAuditDto
{
    public Guid Id { get; set; }
    public Guid ModId { get; set; }
    public Guid OperatorUserId { get; set; }
    public string OperatorName { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public class ModAdminQueryInput : PageRequest
{
    public Guid? GameId { get; set; }
    public Guid? AuthorId { get; set; }
    public short? Status { get; set; }
    public string? Category { get; set; }
    public string? Keyword { get; set; }
}

public class ChangeModStatusInput
{
    [Required]
    public short Status { get; set; }

    [Required]
    [StringLength(500, MinimumLength = 2)]
    public string Reason { get; set; } = string.Empty;
}
