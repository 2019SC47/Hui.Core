using Hui.Core.Paging;

namespace Hui.Core.Contract.Partner;

public interface IPartnerContractService
{
    Task<PageResult<PartnerContractDto>> GetListAsync(Guid userId, Guid companyId, PartnerContractQuery input);
    Task<PartnerContractDetailDto> GetDetailAsync(Guid userId, Guid companyId, Guid id);
}
