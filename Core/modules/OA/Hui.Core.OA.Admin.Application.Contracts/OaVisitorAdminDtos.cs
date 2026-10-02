using Hui.Core.Paging;

namespace Hui.Core.OA.Admin;

public sealed class OaVisitorAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public short? Status { get; set; }
    public string? ExecutionStatus { get; set; }
}

public sealed class OaVisitorAdminDto : OaVisitorRequestDto
{
    public Guid ApplicantUserId { get; set; }
    public Guid EmployeeId { get; set; }
    public Guid DepartmentId { get; set; }
}
