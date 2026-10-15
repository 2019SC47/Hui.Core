using SqlSugar;

namespace Hui.Core.Literature.Entities;

[SugarTable("lit_reading_progress")]
public class LiteratureReadingProgress
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "user_id")]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "work_id")]
    public Guid WorkId { get; set; }

    [SugarColumn(ColumnName = "chapter_id")]
    public Guid ChapterId { get; set; }

    [SugarColumn(ColumnName = "position")]
    public int Position { get; set; }

    [SugarColumn(ColumnName = "updated_at")]
    public DateTime UpdatedAt { get; set; }
}
