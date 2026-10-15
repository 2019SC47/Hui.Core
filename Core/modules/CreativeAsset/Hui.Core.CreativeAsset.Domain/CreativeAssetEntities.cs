using SqlSugar;

namespace Hui.Core.CreativeAsset.Entities;

[SugarTable("asset_item")]
public class AssetItem
{
    [SugarColumn(IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "owner_user_id")]
    public Guid OwnerUserId { get; set; }

    [SugarColumn(ColumnName = "category", Length = 32)]
    public string Category { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "title", Length = 200)]
    public string Title { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "description", IsNullable = true)]
    public string? Description { get; set; }

    [SugarColumn(ColumnName = "tags", Length = 500, IsNullable = true)]
    public string? Tags { get; set; }

    [SugarColumn(ColumnName = "visibility", Length = 32)]
    public string Visibility { get; set; } = CreativeAssetVisibilities.Private;

    [SugarColumn(ColumnName = "license_type", Length = 32)]
    public string LicenseType { get; set; } = CreativeAssetLicenses.Proprietary;

    [SugarColumn(ColumnName = "status")]
    public int Status { get; set; } = CreativeAssetStatuses.Draft;

    [SugarColumn(ColumnName = "current_version_id", IsNullable = true)]
    public Guid? CurrentVersionId { get; set; }

    [SugarColumn(ColumnName = "download_count")]
    public int DownloadCount { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}

[SugarTable("asset_version")]
public class AssetVersion
{
    [SugarColumn(IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "asset_id")]
    public Guid AssetId { get; set; }

    [SugarColumn(ColumnName = "version_number")]
    public int VersionNumber { get; set; }

    [SugarColumn(ColumnName = "storage_file_id")]
    public Guid StorageFileId { get; set; }

    [SugarColumn(ColumnName = "file_name", Length = 255)]
    public string FileName { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "file_size")]
    public long FileSize { get; set; }

    [SugarColumn(ColumnName = "file_hash", Length = 128, IsNullable = true)]
    public string? FileHash { get; set; }

    [SugarColumn(ColumnName = "content_type", Length = 128, IsNullable = true)]
    public string? ContentType { get; set; }

    [SugarColumn(ColumnName = "change_log", IsNullable = true)]
    public string? ChangeLog { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}

[SugarTable("asset_project")]
public class AssetProject
{
    [SugarColumn(IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "owner_user_id")]
    public Guid OwnerUserId { get; set; }

    [SugarColumn(ColumnName = "name", Length = 200)]
    public string Name { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "description", IsNullable = true)]
    public string? Description { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}

[SugarTable("asset_project_item")]
public class AssetProjectItem
{
    [SugarColumn(IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "project_id")]
    public Guid ProjectId { get; set; }

    [SugarColumn(ColumnName = "asset_id")]
    public Guid AssetId { get; set; }

    [SugarColumn(ColumnName = "asset_version_id")]
    public Guid AssetVersionId { get; set; }

    [SugarColumn(ColumnName = "purpose", Length = 100, IsNullable = true)]
    public string? Purpose { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}

[SugarTable("asset_audit")]
public class AssetAudit
{
    [SugarColumn(IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "asset_id")]
    public Guid AssetId { get; set; }

    [SugarColumn(ColumnName = "action", Length = 32)]
    public string Action { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "operator_user_id")]
    public Guid OperatorUserId { get; set; }

    [SugarColumn(ColumnName = "reason")]
    public string Reason { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}
