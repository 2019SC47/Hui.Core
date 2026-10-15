using SqlSugar;

namespace Hui.Core.Feedback.Entities;

[SugarTable("fb_feedback_vote")]
public class FeedbackVote
{
    [SugarColumn(ColumnName = "feedback_id", IsPrimaryKey = true)]
    public Guid FeedbackId { get; set; }

    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}
