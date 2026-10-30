using SqlSugar;

namespace Hui.Core.Circle.Entities;

[SugarTable("circle")]
public class CircleInfo
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "owner_user_id")] public Guid OwnerUserId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "avatar_file_id", IsNullable = true)] public Guid? AvatarFileId { get; set; }
    [SugarColumn(ColumnName = "cover_file_id", IsNullable = true)] public Guid? CoverFileId { get; set; }
    [SugarColumn(ColumnName = "visibility")] public string Visibility { get; set; } = CircleVisibilities.Public;
    [SugarColumn(ColumnName = "join_policy")] public string JoinPolicy { get; set; } = CircleJoinPolicies.Open;
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = CircleStatuses.Active;
    [SugarColumn(ColumnName = "member_count")] public int MemberCount { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("circle_member")]
public class CircleMember
{
    [SugarColumn(ColumnName = "circle_id", IsPrimaryKey = true)] public Guid CircleId { get; set; }
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "role_code")] public string RoleCode { get; set; } = CircleMemberRoles.Member;
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = CircleMemberStatuses.Active;
    [SugarColumn(ColumnName = "joined_at")] public DateTime JoinedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("circle_join_request")]
public class CircleJoinRequest
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "circle_id")] public Guid CircleId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "message", IsNullable = true)] public string? Message { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = CircleJoinRequestStatuses.Pending;
    [SugarColumn(ColumnName = "handled_by", IsNullable = true)] public Guid? HandledBy { get; set; }
    [SugarColumn(ColumnName = "handled_at", IsNullable = true)] public DateTime? HandledAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("circle_governance_audit")]
public class CircleGovernanceAudit
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "circle_id")] public Guid CircleId { get; set; }
    [SugarColumn(ColumnName = "action")] public string Action { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "operator_user_id")] public Guid OperatorUserId { get; set; }
    [SugarColumn(ColumnName = "before_member_count")] public int BeforeMemberCount { get; set; }
    [SugarColumn(ColumnName = "after_member_count")] public int AfterMemberCount { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
