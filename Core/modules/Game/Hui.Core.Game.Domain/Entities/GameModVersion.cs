using SqlSugar;

namespace Hui.Core.Game.Entities;

[SugarTable("game_mod_version")]
public class GameModVersion
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "mod_id")]
    public Guid ModId { get; set; }

    [SugarColumn(ColumnName = "version_str")]
    public string VersionStr { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "version_code")]
    public int VersionCode { get; set; }

    [SugarColumn(ColumnName = "game_version_range", IsNullable = true)]
    public string? GameVersionRange { get; set; }

    [SugarColumn(ColumnName = "storage_file_id")]
    public Guid StorageFileId { get; set; }

    [SugarColumn(ColumnName = "file_name")]
    public string FileName { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "file_size")]
    public long FileSize { get; set; }

    [SugarColumn(ColumnName = "file_hash", IsNullable = true)]
    public string? FileHash { get; set; }

    [SugarColumn(ColumnName = "changelog", IsNullable = true)]
    public string? Changelog { get; set; }

    [SugarColumn(ColumnName = "status")]
    public short Status { get; set; } = 1;

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}
