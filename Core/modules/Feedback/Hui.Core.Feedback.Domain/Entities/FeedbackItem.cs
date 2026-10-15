using SqlSugar;

namespace Hui.Core.Feedback.Entities;

[SugarTable("fb_feedback")]
public class FeedbackItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "product_code")]
    public string ProductCode { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "type")]
    public string Type { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "title")]
    public string Title { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "description")]
    public string Description { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "submitter_user_id")]
    public Guid SubmitterUserId { get; set; }

    [SugarColumn(ColumnName = "assignee_user_id", IsNullable = true)]
    public Guid? AssigneeUserId { get; set; }

    [SugarColumn(ColumnName = "status")]
    public string Status { get; set; } = FeedbackStatuses.Pending;

    [SugarColumn(ColumnName = "revision")]
    public int Revision { get; set; }

    [SugarColumn(ColumnName = "is_public")]
    public bool IsPublic { get; set; }

    [SugarColumn(ColumnName = "published_at", IsNullable = true)]
    public DateTime? PublishedAt { get; set; }

    [SugarColumn(ColumnName = "vote_count")]
    public int VoteCount { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}
