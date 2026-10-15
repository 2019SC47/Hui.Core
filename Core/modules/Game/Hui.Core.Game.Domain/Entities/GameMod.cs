using SqlSugar;

namespace Hui.Core.Game.Entities;

[SugarTable("game_mod")]
public class GameMod
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "game_id")]
    public Guid GameId { get; set; }

    [SugarColumn(ColumnName = "author_id")]
    public Guid AuthorId { get; set; }

    [SugarColumn(ColumnName = "mod_identifier")]
    public string ModIdentifier { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "title")]
    public string Title { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "summary", IsNullable = true)]
    public string? Summary { get; set; }

    [SugarColumn(ColumnName = "description", IsNullable = true)]
    public string? Description { get; set; }

    [SugarColumn(ColumnName = "cover", IsNullable = true)]
    public string? Cover { get; set; }

    [SugarColumn(ColumnName = "category")]
    public string Category { get; set; } = ModCategories.Data;

    [SugarColumn(ColumnName = "tags", IsNullable = true)]
    public string? Tags { get; set; }

    [SugarColumn(ColumnName = "license")]
    public string License { get; set; } = "CC-BY-4.0";

    [SugarColumn(ColumnName = "api_version")]
    public int ApiVersion { get; set; } = ModSecurityRules.SupportedApiVersion;

    [SugarColumn(ColumnName = "status")]
    public short Status { get; set; } = ModStatuses.Draft;

    [SugarColumn(ColumnName = "current_version_id", IsNullable = true)]
    public Guid? CurrentVersionId { get; set; }

    [SugarColumn(ColumnName = "download_count")]
    public int DownloadCount { get; set; }

    [SugarColumn(ColumnName = "subscription_count")]
    public int SubscriptionCount { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}
