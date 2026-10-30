using Hui.Core.Paging;

namespace Hui.Core.ServiceDesk;

public interface IServiceDeskRequestService
{
    Task<ServiceDeskCreateResult> CreateAsync(Guid orgId, Guid actorUserId, CreateServiceDeskRequestInput input);
    Task<PageResult<ServiceDeskRequestDto>> GetMineAsync(Guid orgId, Guid actorUserId, ServiceDeskRequestQuery input);
    Task<ServiceDeskRequestDto?> GetMineAsync(Guid orgId, Guid actorUserId, Guid id);
    Task<PageResult<ServiceDeskNoteDto>> GetNotesAsync(Guid orgId, Guid actorUserId, Guid requestId, PageRequest input);
}
