using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.ServiceDesk.Admin;

public sealed class AssignServiceDeskRequestInput
{
    public Guid CommandId { get; set; }
    [Range(1, int.MaxValue)] public int ExpectedRevision { get; set; }
    public Guid AssigneeUserId { get; set; }
    [Required, MaxLength(2000)] public string Content { get; set; } = string.Empty;
}

public sealed class AddServiceDeskNoteInput
{
    public Guid CommandId { get; set; }
    [Range(1, int.MaxValue)] public int ExpectedRevision { get; set; }
    [Required, MaxLength(2000)] public string Content { get; set; } = string.Empty;
}

public sealed class ServiceDeskHandlerQuery : PageRequest
{
    [MaxLength(200)] public string? Keyword { get; set; }
}

public sealed class ServiceDeskHandlerDto
{
    public Guid UserId { get; set; }
    public string EmployeeNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
}

public sealed record ServiceDeskCommandResult(Guid Id, int Revision, string Status, bool Replayed);

public interface IServiceDeskAdminService
{
    Task<PageResult<ServiceDeskRequestDto>> GetRequestsAsync(Guid orgId, ServiceDeskRequestQuery input);
    Task<ServiceDeskRequestDto?> GetRequestAsync(Guid orgId, Guid id);
    Task<PageResult<ServiceDeskHandlerDto>> GetHandlersAsync(Guid orgId, ServiceDeskHandlerQuery input);
    Task<PageResult<ServiceDeskNoteDto>> GetNotesAsync(Guid orgId, Guid requestId, PageRequest input);
    Task<ServiceDeskCommandResult> AssignAsync(Guid orgId, Guid actorUserId, Guid requestId, AssignServiceDeskRequestInput input);
    Task<ServiceDeskCommandResult> AddNoteAsync(Guid orgId, Guid actorUserId, Guid requestId, AddServiceDeskNoteInput input);
}
