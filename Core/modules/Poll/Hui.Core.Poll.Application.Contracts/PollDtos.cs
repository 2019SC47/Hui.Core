using System.ComponentModel.DataAnnotations;

namespace Hui.Core.Poll;

public sealed class PollOptionInput
{
    [Required, StringLength(500)] public string Text { get; set; } = string.Empty;
    [StringLength(1000)] public string? Description { get; set; }
    public int Sort { get; set; }
}

public class SavePollInput
{
    [Required, StringLength(300)] public string Title { get; set; } = string.Empty;
    [StringLength(2000)] public string? Description { get; set; }
    public string ChoiceMode { get; set; } = PollChoiceModes.Single;
    public int MinChoices { get; set; } = 1;
    public int MaxChoices { get; set; } = 1;
    public bool AllowChange { get; set; }
    public string ResultPolicy { get; set; } = PollResultPolicies.Always;
    public DateTime? StartsAt { get; set; }
    public DateTime? EndsAt { get; set; }
    [Required] public List<PollOptionInput> Options { get; set; } = [];
}

public sealed class CreatePollInput : SavePollInput
{
}

public sealed class UpdatePollInput : SavePollInput
{
    public int ExpectedRevision { get; set; }
}

public sealed class PollStateCommandInput
{
    public int ExpectedRevision { get; set; }
}

public sealed class PollOptionDto
{
    public Guid Id { get; set; }
    public int OptionNo { get; set; }
    public string Text { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool Enabled { get; set; }
    public int Sort { get; set; }
}

public sealed class PollDto
{
    public Guid Id { get; set; }
    public Guid CreatorUserId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Status { get; set; } = string.Empty;
    public string ChoiceMode { get; set; } = string.Empty;
    public int MinChoices { get; set; }
    public int MaxChoices { get; set; }
    public bool AllowChange { get; set; }
    public string AnonymousMode { get; set; } = string.Empty;
    public string ResultPolicy { get; set; } = string.Empty;
    public string VoterPolicy { get; set; } = string.Empty;
    public DateTime? StartsAt { get; set; }
    public DateTime? EndsAt { get; set; }
    public DateTime? ClosedAt { get; set; }
    public int Revision { get; set; }
    public long ResultRevision { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public List<PollOptionDto> Options { get; set; } = [];
}

public sealed class SubmitPollBallotInput
{
    [Required] public List<Guid> OptionIds { get; set; } = [];
    public Guid ClientCommandId { get; set; }
    public int? ExpectedRevision { get; set; }
}

public sealed class PollBallotDto
{
    public Guid Id { get; set; }
    public Guid PollId { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public DateTime SubmittedAt { get; set; }
    public List<Guid> OptionIds { get; set; } = [];
    public bool Replayed { get; set; }
}

public sealed class PollResultOptionDto
{
    public Guid Id { get; set; }
    public int OptionNo { get; set; }
    public string Text { get; set; } = string.Empty;
    public bool Enabled { get; set; }
    public long? VoteCount { get; set; }
    public int Sort { get; set; }
}

public sealed class PollResultDto
{
    public Guid PollId { get; set; }
    public string Status { get; set; } = string.Empty;
    public bool Visible { get; set; }
    public long ResultRevision { get; set; }
    public long? TotalBallots { get; set; }
    public long? TotalChoices { get; set; }
    public List<PollResultOptionDto> Options { get; set; } = [];
}

public sealed class PollBindingDto
{
    public Guid PollId { get; set; }
    public string TargetType { get; set; } = string.Empty;
    public Guid TargetId { get; set; }
    public string BindRole { get; set; } = "primary";
}

public sealed class PollAdminQuery : Hui.Core.Paging.PageRequest
{
    public string? Keyword { get; set; }
    public string? Status { get; set; }
    public Guid? CreatorUserId { get; set; }
}

public sealed class PollAdminListItemDto
{
    public Guid Id { get; set; }
    public Guid CreatorUserId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string ChoiceMode { get; set; } = string.Empty;
    public bool AllowChange { get; set; }
    public long TotalBallots { get; set; }
    public long TotalChoices { get; set; }
    public int Revision { get; set; }
    public long ResultRevision { get; set; }
    public DateTime? EndsAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class PollAdminDetailDto
{
    public PollDto Poll { get; set; } = new();
    public long TotalBallots { get; set; }
    public long TotalChoices { get; set; }
    public List<PollBindingDto> Bindings { get; set; } = [];
    public List<PollGovernanceAuditDto> RecentAudits { get; set; } = [];
}

public sealed class PollGovernanceInput
{
    public int ExpectedRevision { get; set; }
    [Required, StringLength(500)] public string Reason { get; set; } = string.Empty;
}

public sealed class InvalidatePollBallotInput
{
    public Guid BallotId { get; set; }
    public int ExpectedRevision { get; set; }
    [Required, StringLength(500)] public string Reason { get; set; } = string.Empty;
}

public sealed class PollRecountInput
{
    [Required, StringLength(500)] public string Reason { get; set; } = string.Empty;
}

public sealed class PollGovernanceAuditDto
{
    public Guid Id { get; set; }
    public Guid PollId { get; set; }
    public Guid? BallotId { get; set; }
    public string Action { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public Guid OperatorUserId { get; set; }
    public string? BeforeStatus { get; set; }
    public string? AfterStatus { get; set; }
    public int? BallotRevision { get; set; }
    public long? BeforeResultRevision { get; set; }
    public long? AfterResultRevision { get; set; }
    public DateTime CreatedAt { get; set; }
}
