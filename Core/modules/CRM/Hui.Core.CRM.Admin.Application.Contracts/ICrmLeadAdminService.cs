using Hui.Core.Paging;

namespace Hui.Core.CRM.Admin;

public interface ICrmLeadAdminService
{
    Task<PageResult<CrmLeadDto>> GetLeadsAsync(Guid orgId, CrmLeadQuery input);
    Task<CrmLeadDto?> GetLeadAsync(Guid orgId, Guid id);
    Task<CrmLeadSaveResult> SaveLeadAsync(Guid orgId, Guid actorUserId, SaveCrmLeadInput input);
    Task<PageResult<CrmOwnerDto>> GetOwnersAsync(Guid orgId, CrmOwnerQuery input);
    Task<PageResult<CrmActivityDto>> GetActivitiesAsync(Guid orgId, Guid leadId, PageRequest input);
    Task<CrmActivityResult> AddActivityAsync(Guid orgId, Guid actorUserId, Guid leadId, AddCrmActivityInput input);
}
