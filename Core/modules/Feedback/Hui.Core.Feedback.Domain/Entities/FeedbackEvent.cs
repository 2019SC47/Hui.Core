using SqlSugar;

namespace Hui.Core.Feedback.Entities;

[SugarTable("fb_feedback_event")]
public class FeedbackEvent
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "feedback_id")]
    public Guid FeedbackId { get; set; }

    [SugarColumn(ColumnName = "from_status", IsNullable = true)]
    public string? FromStatus { get; set; }

    [SugarColumn(ColumnName = "to_status")]
    public string ToStatus { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "actor_user_id")]
    public Guid ActorUserId { get; set; }

    [SugarColumn(ColumnName = "public_message", IsNullable = true)]
    public string? PublicMessage { get; set; }

    [SugarColumn(ColumnName = "internal_note", IsNullable = true)]
    public string? InternalNote { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}
