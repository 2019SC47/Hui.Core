using SqlSugar;

namespace Hui.Core.Feedback.Entities;

[SugarTable("fb_feedback_attachment")]
public class FeedbackAttachment
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "feedback_id")]
    public Guid FeedbackId { get; set; }

    [SugarColumn(ColumnName = "file_id")]
    public Guid FileId { get; set; }

    [SugarColumn(ColumnName = "sort_order")]
    public int SortOrder { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}
