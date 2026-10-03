using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_content_mention")]
public sealed class SContentMention
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "source_type")] public string SourceType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "source_id")] public Guid SourceId { get; set; }
    [SugarColumn(ColumnName = "root_biz_type")] public string RootBizType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "root_biz_id")] public Guid RootBizId { get; set; }
    [SugarColumn(ColumnName = "actor_user_id")] public Guid ActorUserId { get; set; }
    [SugarColumn(ColumnName = "mentioned_user_id")] public Guid MentionedUserId { get; set; }
    [SugarColumn(ColumnName = "start_index")] public int StartIndex { get; set; }
    [SugarColumn(ColumnName = "text_length")] public int TextLength { get; set; }
    [SugarColumn(ColumnName = "display_text")] public string DisplayText { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
