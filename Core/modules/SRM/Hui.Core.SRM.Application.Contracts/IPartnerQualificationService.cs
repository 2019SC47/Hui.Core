using Hui.Core.Paging;

namespace Hui.Core.SRM.Partner;

public interface IPartnerQualificationService
{
    Task<PageResult<PartnerQualificationDto>> GetListAsync(Guid userId, Guid companyId, PartnerQualificationQuery input);
    Task<PartnerQualificationDetailDto> GetDetailAsync(Guid userId, Guid companyId, Guid id);
}
