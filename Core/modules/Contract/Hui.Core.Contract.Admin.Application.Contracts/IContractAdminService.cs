using Hui.Core.Paging;

namespace Hui.Core.Contract.Admin;

public interface IContractAdminService
{
    Task<PageResult<ContractDto>> GetContractsAsync(Guid orgId, ContractQuery input);
    Task<ContractDetailDto?> GetContractAsync(Guid orgId, Guid id);
    Task SaveVersionAttachmentsAsync(Guid orgId, Guid userId, Guid contractId, Guid versionId, SaveVersionAttachmentsInput input);
    Task<PageResult<ContractGrantDto>> GetGrantsAsync(Guid orgId, Guid contractId, ContractGrantQuery input);
    Task<ContractGrantCommandResult> SaveGrantAsync(Guid orgId, Guid userId, Guid contractId, SaveContractGrantInput input);
    Task RevokeGrantAsync(Guid orgId, Guid userId, Guid contractId, RevokeContractGrantInput input);
}
