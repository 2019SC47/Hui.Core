using Hui.Core.Paging;

namespace Hui.Core.HRM;

public interface IHrmProfileService
{
    Task<HrmMyProfileDto?> GetMyProfileAsync(Guid orgId, Guid userId);
    Task<PageResult<HrmMyAssignmentDto>> GetMyAssignmentsAsync(Guid orgId, Guid userId, PageRequest input);
    Task<PageResult<HrmMyContractDto>> GetMyContractsAsync(Guid orgId, Guid userId, PageRequest input);
    Task<HrmMyContractDto?> GetMyContractAsync(Guid orgId, Guid userId, Guid id);
}
