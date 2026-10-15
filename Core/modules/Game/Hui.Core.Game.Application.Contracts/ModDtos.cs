using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.Game;

public class ModSummaryDto
{
    public Guid Id { get; set; }
    public Guid GameId { get; set; }
    public string GameName { get; set; } = string.Empty;
    public Guid AuthorId { get; set; }
    public string AuthorName { get; set; } = string.Empty;
    public string ModIdentifier { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string? Cover { get; set; }
    public string Category { get; set; } = string.Empty;
    public string? Tags { get; set; }
    public string License { get; set; } = string.Empty;
    public int ApiVersion { get; set; }
    public short Status { get; set; }
    public string? CurrentVersionStr { get; set; }
    public int DownloadCount { get; set; }
    public int SubscriptionCount { get; set; }
    public bool IsSubscribed { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public class ModDetailDto : ModSummaryDto
{
    public string? Description { get; set; }
    public List<ModVersionDto> Versions { get; set; } = [];
}

public class ModVersionDto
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

public class CreateModInput
{
    [Required]
    public Guid GameId { get; set; }

    [Required]
    [StringLength(64, MinimumLength = 1)]
    public string ModIdentifier { get; set; } = string.Empty;

    [Required]
    [StringLength(200, MinimumLength = 1)]
    public string Title { get; set; } = string.Empty;

    [StringLength(500)]
    public string? Summary { get; set; }

    public string? Description { get; set; }

    [StringLength(500)]
    public string? Cover { get; set; }

    [Required]
    [StringLength(32)]
    public string Category { get; set; } = ModCategories.Data;

    [StringLength(500)]
    public string? Tags { get; set; }

    [Required]
    [StringLength(64)]
    public string License { get; set; } = "CC-BY-4.0";
}

public class UpdateModInput
{
    [Required]
    [StringLength(200, MinimumLength = 1)]
    public string Title { get; set; } = string.Empty;

    [StringLength(500)]
    public string? Summary { get; set; }

    public string? Description { get; set; }

    [StringLength(500)]
    public string? Cover { get; set; }

    [Required]
    [StringLength(32)]
    public string Category { get; set; } = ModCategories.Data;

    [StringLength(500)]
    public string? Tags { get; set; }

    [Required]
    [StringLength(64)]
    public string License { get; set; } = "CC-BY-4.0";
}

public class CreateModVersionInput
{
    [Required]
    [StringLength(32, MinimumLength = 1)]
    public string VersionStr { get; set; } = string.Empty;

    [StringLength(64)]
    public string? GameVersionRange { get; set; }

    [Required]
    public Guid StorageFileId { get; set; }

    public string? Changelog { get; set; }
}

public class ModQueryInput : PageRequest
{
    public Guid? GameId { get; set; }
    public string? Category { get; set; }
    public string? Keyword { get; set; }
    public string? SortBy { get; set; } // "downloads", "subscriptions", "latest"
}
