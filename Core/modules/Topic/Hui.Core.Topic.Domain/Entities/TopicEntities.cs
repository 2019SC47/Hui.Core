using SqlSugar;

namespace Hui.Core.Topic.Entities;

[SugarTable("topic")]
public class TopicInfo
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "creator_user_id")] public Guid CreatorUserId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "cover_file_id", IsNullable = true)] public Guid? CoverFileId { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = TopicStatuses.Active;
    [SugarColumn(ColumnName = "follower_count")] public long FollowerCount { get; set; }
    [SugarColumn(ColumnName = "content_count")] public long ContentCount { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("topic_binding")]
public class TopicBinding
{
    [SugarColumn(ColumnName = "topic_id", IsPrimaryKey = true)] public Guid TopicId { get; set; }
    [SugarColumn(ColumnName = "target_type", IsPrimaryKey = true)] public string TargetType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "target_id", IsPrimaryKey = true)] public Guid TargetId { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("topic_follow")]
public class TopicFollow
{
    [SugarColumn(ColumnName = "topic_id", IsPrimaryKey = true)] public Guid TopicId { get; set; }
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "followed_at")] public DateTime FollowedAt { get; set; }
}

[SugarTable("topic_governance_audit")]
public class TopicGovernanceAudit
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "topic_id")] public Guid TopicId { get; set; }
    [SugarColumn(ColumnName = "action")] public string Action { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "operator_user_id")] public Guid OperatorUserId { get; set; }
    [SugarColumn(ColumnName = "before_follower_count")] public long BeforeFollowerCount { get; set; }
    [SugarColumn(ColumnName = "after_follower_count")] public long AfterFollowerCount { get; set; }
    [SugarColumn(ColumnName = "before_content_count")] public long BeforeContentCount { get; set; }
    [SugarColumn(ColumnName = "after_content_count")] public long AfterContentCount { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
