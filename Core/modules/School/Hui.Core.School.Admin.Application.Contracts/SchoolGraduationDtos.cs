using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.School.Admin;

public sealed class SchoolTrainingPlanQuery : PageRequest
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid? MajorId { get; set; }
    public Guid? GradeId { get; set; }
    public string? Status { get; set; }
    public string? Keyword { get; set; }
}

public sealed class SchoolTrainingPlanOptionDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid MajorId { get; set; }
    public string MajorCode { get; set; } = string.Empty;
    public string MajorName { get; set; } = string.Empty;
    public Guid GradeId { get; set; }
    public string GradeCode { get; set; } = string.Empty;
    public string GradeName { get; set; } = string.Empty;
    public int VersionNo { get; set; }
    public string Status { get; set; } = string.Empty;
}

public sealed class SaveSchoolTrainingPlanInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid MajorId { get; set; }
    public Guid GradeId { get; set; }
    [Range(1, int.MaxValue)] public int VersionNo { get; set; }
    [Range(typeof(decimal), "0.01", "99999.99")] public decimal RequiredCredits { get; set; }
    [Range(typeof(decimal), "1", "100")] public decimal PassScore { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [MinLength(1), MaxLength(500)] public List<SaveSchoolTrainingPlanItemInput> Items { get; set; } = [];
}

public sealed class SaveSchoolTrainingPlanItemInput
{
    public Guid CourseId { get; set; }
    public bool Required { get; set; } = true;
    [Range(typeof(decimal), "0.01", "999.99")] public decimal MinCredits { get; set; }
}

public sealed class PublishSchoolTrainingPlanInput
{
    public Guid SchoolId { get; set; }
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class SchoolTrainingPlanItemDto
{
    public Guid Id { get; set; }
    public int LineNo { get; set; }
    public Guid CourseId { get; set; }
    public string CourseCode { get; set; } = string.Empty;
    public string CourseName { get; set; } = string.Empty;
    public decimal CourseCredits { get; set; }
    public bool Required { get; set; }
    public decimal MinCredits { get; set; }
}

public sealed class SchoolTrainingPlanDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid MajorId { get; set; }
    public string MajorName { get; set; } = string.Empty;
    public Guid GradeId { get; set; }
    public string GradeName { get; set; } = string.Empty;
    public int VersionNo { get; set; }
    public decimal RequiredCredits { get; set; }
    public decimal PassScore { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<SchoolTrainingPlanItemDto> Items { get; set; } = [];
}

public sealed class SchoolGraduationCheckQuery : PageRequest
{
    public Guid SchoolId { get; set; }
    public Guid? StudentId { get; set; }
    public Guid? TrainingPlanId { get; set; }
    public string? Result { get; set; }
}

public sealed class RunSchoolGraduationCheckInput
{
    public Guid SchoolId { get; set; }
    public Guid TrainingPlanId { get; set; }
    public Guid CommandId { get; set; }
    [MinLength(1), MaxLength(500)] public List<Guid> StudentIds { get; set; } = [];
}

public sealed class SchoolGraduationIssueDto
{
    public string Code { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public Guid? CourseId { get; set; }
}

public sealed class SchoolGraduationCheckDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public Guid TrainingPlanId { get; set; }
    public string TrainingPlanLabel { get; set; } = string.Empty;
    public int TrainingPlanVersion { get; set; }
    public string RuleVersion { get; set; } = string.Empty;
    public string Result { get; set; } = string.Empty;
    public List<SchoolGraduationIssueDto> Issues { get; set; } = [];
    public DateTime CheckedAt { get; set; }
}
