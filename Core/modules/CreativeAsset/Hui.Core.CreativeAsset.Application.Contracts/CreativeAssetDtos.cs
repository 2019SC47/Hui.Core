using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.CreativeAsset;

public sealed class CreateAssetInput
{
    [Required, MaxLength(32)]
    public string Category { get; set; } = string.Empty;

    [Required, MinLength(2), MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string? Description { get; set; }

    [MaxLength(500)]
    public string? Tags { get; set; }

    [Required, MaxLength(32)]
    public string Visibility { get; set; } = CreativeAssetVisibilities.Private;

    [Required, MaxLength(32)]
    public string LicenseType { get; set; } = CreativeAssetLicenses.Proprietary;
}

public sealed class UpdateAssetInput
{
    [Required, MinLength(2), MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string? Description { get; set; }

    [MaxLength(500)]
    public string? Tags { get; set; }

    [Required, MaxLength(32)]
    public string Visibility { get; set; } = CreativeAssetVisibilities.Private;

    [Required, MaxLength(32)]
    public string LicenseType { get; set; } = CreativeAssetLicenses.Proprietary;
}

public sealed class CreateAssetVersionInput
{
    [Required]
    public Guid StorageFileId { get; set; }

    [MaxLength(1000)]
    public string? ChangeLog { get; set; }
}

public sealed class AssetQueryInput : PageRequest
{
    public string? Category { get; set; }
    public string? LicenseType { get; set; }
    public string? Keyword { get; set; }
}

public sealed class AssetListDto
{
    public Guid Id { get; set; }
    public Guid OwnerUserId { get; set; }
    public string OwnerName { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Tags { get; set; }
    public string Visibility { get; set; } = string.Empty;
    public string LicenseType { get; set; } = string.Empty;
    public int Status { get; set; }
    public int DownloadCount { get; set; }
    public int LatestVersionNumber { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class AssetVersionDto
{
    public Guid Id { get; set; }
    public Guid AssetId { get; set; }
    public int VersionNumber { get; set; }
    public Guid StorageFileId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public long FileSize { get; set; }
    public string? ContentType { get; set; }
    public string DownloadUrl { get; set; } = string.Empty;
    public string? ChangeLog { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class AssetDetailDto
{
    public Guid Id { get; set; }
    public Guid OwnerUserId { get; set; }
    public string OwnerName { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Tags { get; set; }
    public string Visibility { get; set; } = string.Empty;
    public string LicenseType { get; set; } = string.Empty;
    public int Status { get; set; }
    public int DownloadCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<AssetVersionDto> Versions { get; set; } = [];
}

public sealed class CreateProjectInput
{
    [Required, MinLength(2), MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Description { get; set; }
}

public sealed class AddProjectItemInput
{
    [Required]
    public Guid AssetId { get; set; }

    [Required]
    public Guid AssetVersionId { get; set; }

    [MaxLength(100)]
    public string? Purpose { get; set; }
}

public sealed class ProjectItemDto
{
    public Guid Id { get; set; }
    public Guid ProjectId { get; set; }
    public Guid AssetId { get; set; }
    public string AssetTitle { get; set; } = string.Empty;
    public Guid AssetVersionId { get; set; }
    public int VersionNumber { get; set; }
    public string FileName { get; set; } = string.Empty;
    public long FileSize { get; set; }
    public string? Purpose { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ProjectDto
{
    public Guid Id { get; set; }
    public Guid OwnerUserId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<ProjectItemDto> Items { get; set; } = [];
}
