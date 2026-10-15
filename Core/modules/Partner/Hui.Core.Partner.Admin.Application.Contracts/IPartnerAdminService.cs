using Hui.Core.Paging;
using Volo.Abp.Application.Services;

namespace Hui.Core.Partner.Admin;

public interface IPartnerAdminService : IApplicationService
{
    Task<PageResult<PartnerCompanyAdminListDto>> GetListAsync(PartnerCompanyAdminQueryInput input);

    Task<PartnerCompanyAdminDetailDto> GetDetailAsync(Guid id);

    Task<AdminOpenCollaborationResultDto> OpenSupplierCollaborationAsync(Guid adminUserId, AdminOpenSupplierCollaborationInput input);

    Task ChangeStatusAsync(Guid id, Guid adminUserId, ChangeCompanyStatusInput input);
}
