using SqlSugar;

namespace Hui.Core.Poll.Entities;

[SugarTable("poll")]
public class PollInfo
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "creator_user_id")] public Guid CreatorUserId { get; set; }
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = PollStatuses.Draft;
    [SugarColumn(ColumnName = "choice_mode")] public string ChoiceMode { get; set; } = PollChoiceModes.Single;
    [SugarColumn(ColumnName = "min_choices")] public int MinChoices { get; set; } = 1;
    [SugarColumn(ColumnName = "max_choices")] public int MaxChoices { get; set; } = 1;
    [SugarColumn(ColumnName = "allow_change")] public bool AllowChange { get; set; }
    [SugarColumn(ColumnName = "anonymous_mode")] public string AnonymousMode { get; set; } = PollAnonymousModes.HiddenIdentity;
    [SugarColumn(ColumnName = "result_policy")] public string ResultPolicy { get; set; } = PollResultPolicies.Always;
    [SugarColumn(ColumnName = "voter_policy")] public string VoterPolicy { get; set; } = PollVoterPolicies.Authenticated;
    [SugarColumn(ColumnName = "starts_at", IsNullable = true)] public DateTime? StartsAt { get; set; }
    [SugarColumn(ColumnName = "ends_at", IsNullable = true)] public DateTime? EndsAt { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "result_revision")] public long ResultRevision { get; set; }

    [SugarColumn(ColumnName = "closed_at", IsNullable = true)] public DateTime? ClosedAt { get; set; }
    [SugarColumn(ColumnName = "total_ballots")] public long TotalBallots { get; set; }
    [SugarColumn(ColumnName = "total_choices")] public long TotalChoices { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("poll_option")]
public class PollOption
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "poll_id")] public Guid PollId { get; set; }
    [SugarColumn(ColumnName = "option_no")] public int OptionNo { get; set; }
    [SugarColumn(ColumnName = "text")] public string Text { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "media_file_id", IsNullable = true)] public Guid? MediaFileId { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "vote_count")] public long VoteCount { get; set; }
    [SugarColumn(ColumnName = "sort")] public int Sort { get; set; }
    [SugarColumn(ColumnName = "metadata", ColumnDataType = "jsonb")] public string Metadata { get; set; } = "{}";
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("poll_binding")]
public class PollBinding
{
    [SugarColumn(ColumnName = "poll_id", IsPrimaryKey = true)] public Guid PollId { get; set; }
    [SugarColumn(ColumnName = "target_type", IsPrimaryKey = true)] public string TargetType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "target_id", IsPrimaryKey = true)] public Guid TargetId { get; set; }
    [SugarColumn(ColumnName = "bind_role", IsPrimaryKey = true)] public string BindRole { get; set; } = "primary";
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("poll_ballot")]
public class PollBallot
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "poll_id")] public Guid PollId { get; set; }
    [SugarColumn(ColumnName = "voter_user_id", IsNullable = true)] public Guid? VoterUserId { get; set; }
    [SugarColumn(ColumnName = "voter_key", IsNullable = true)] public string? VoterKey { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "submitted_at")] public DateTime SubmittedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = PollBallotStatuses.Valid;
    [SugarColumn(ColumnName = "client_command_id", IsNullable = true)] public Guid? ClientCommandId { get; set; }
}

[SugarTable("poll_ballot_choice")]
public class PollBallotChoice
{
    [SugarColumn(ColumnName = "ballot_id", IsPrimaryKey = true)] public Guid BallotId { get; set; }
    [SugarColumn(ColumnName = "option_id", IsPrimaryKey = true)] public Guid OptionId { get; set; }
    [SugarColumn(ColumnName = "rank_no", IsNullable = true)] public int? RankNo { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("poll_ballot_command")]
public class PollBallotCommand
{
    [SugarColumn(ColumnName = "poll_id", IsPrimaryKey = true)] public Guid PollId { get; set; }
    [SugarColumn(ColumnName = "voter_user_id", IsPrimaryKey = true)] public Guid VoterUserId { get; set; }
    [SugarColumn(ColumnName = "client_command_id", IsPrimaryKey = true)] public Guid ClientCommandId { get; set; }
    [SugarColumn(ColumnName = "ballot_id")] public Guid BallotId { get; set; }
    [SugarColumn(ColumnName = "ballot_revision")] public int BallotRevision { get; set; }
    [SugarColumn(ColumnName = "option_ids", ColumnDataType = "jsonb")] public string OptionIds { get; set; } = "[]";
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("poll_governance_audit")]
public class PollGovernanceAudit
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "poll_id")] public Guid PollId { get; set; }
    [SugarColumn(ColumnName = "ballot_id", IsNullable = true)] public Guid? BallotId { get; set; }
    [SugarColumn(ColumnName = "action")] public string Action { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "operator_user_id")] public Guid OperatorUserId { get; set; }
    [SugarColumn(ColumnName = "before_status", IsNullable = true)] public string? BeforeStatus { get; set; }
    [SugarColumn(ColumnName = "after_status", IsNullable = true)] public string? AfterStatus { get; set; }
    [SugarColumn(ColumnName = "ballot_revision", IsNullable = true)] public int? BallotRevision { get; set; }
    [SugarColumn(ColumnName = "before_result_revision", IsNullable = true)] public long? BeforeResultRevision { get; set; }
    [SugarColumn(ColumnName = "after_result_revision", IsNullable = true)] public long? AfterResultRevision { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
