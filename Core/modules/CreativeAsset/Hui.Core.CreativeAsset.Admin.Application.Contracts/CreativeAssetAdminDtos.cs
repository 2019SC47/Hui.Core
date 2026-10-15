using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.CreativeAsset.Admin;

public sealed class CreativeAssetAdminQueryInput : PageRequest
{
    public string? Category { get; set; }
    public string? LicenseType { get; set; }
    public int? Status { get; set; }
    public string? Keyword { get; set; }
}

public sealed class ChangeAssetStatusInput
{
    [Range(0, 2)]
    public int Status { get; set; }

    [Required, MinLength(2), MaxLength(500)]
    public string Reason { get; set; } = string.Empty;
}

public sealed class CreativeAssetAdminListDto
{
    public Guid Id { get; set; }
    public Guid OwnerUserId { get; set; }
    public string OwnerUsername { get; set; } = string.Empty;
    public string OwnerName { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Visibility { get; set; } = string.Empty;
    public string LicenseType { get; set; } = string.Empty;
    public int Status { get; set; }
    public int DownloadCount { get; set; }
    public int VersionCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class AssetAuditLogDto
{
    public Guid Id { get; set; }
    public string Action { get; set; } = string.Empty;
    public Guid OperatorUserId { get; set; }
    public string OperatorName { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public sealed class CreativeAssetAdminDetailDto
{
    public Guid Id { get; set; }
    public Guid OwnerUserId { get; set; }
    public string OwnerUsername { get; set; } = string.Empty;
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
    public DateTime? UpdatedAt { get; set; }
    public List<AssetVersionDto> Versions { get; set; } = [];
    public List<AssetAuditLogDto> AuditLogs { get; set; } = [];
}
