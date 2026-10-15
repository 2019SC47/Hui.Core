using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Users;

namespace Hui.Core.Partner.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/partner")]
public class PartnerAdminController(IPartnerAdminService adminService) : BaseApiController
{
    [HttpGet("companies")]
    public Task<ApiResponse<PageResult<PartnerCompanyAdminListDto>>> GetListAsync([FromQuery] PartnerCompanyAdminQueryInput input) =>
        SuccessAsync(adminService.GetListAsync(input));

    [HttpGet("companies/{id:guid}")]
    public Task<ApiResponse<PartnerCompanyAdminDetailDto>> GetDetailAsync(Guid id) =>
        SuccessAsync(adminService.GetDetailAsync(id));

    [HttpPost("invitations")]
    public Task<ApiResponse<AdminOpenCollaborationResultDto>> OpenSupplierCollaborationAsync([FromBody] AdminOpenSupplierCollaborationInput input) =>
        SuccessAsync(adminService.OpenSupplierCollaborationAsync(CurrentUser.GetId(), input));

    [HttpPost("companies/{id:guid}/status")]
    public async Task<ApiResponse<object?>> ChangeStatusAsync(Guid id, [FromBody] ChangeCompanyStatusInput input)
    {
        await adminService.ChangeStatusAsync(id, CurrentUser.GetId(), input);
        return Success();
    }
}
