using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp;
using Volo.Abp.Users;

namespace Hui.Core.SRM.Partner.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/partner/srm")]
public sealed class PartnerQualificationController(IPartnerQualificationService service) : BaseApiController
{
    [HttpGet("qualifications")]
    public Task<ApiResponse<PageResult<PartnerQualificationDto>>> GetListAsync([FromQuery] PartnerQualificationQuery input) =>
        SuccessAsync(service.GetListAsync(CurrentUser.GetId(), GetCompanyId(), input));

    [HttpGet("qualifications/{id:guid}")]
    public Task<ApiResponse<PartnerQualificationDetailDto>> GetDetailAsync(Guid id) =>
        SuccessAsync(service.GetDetailAsync(CurrentUser.GetId(), GetCompanyId(), id));

    private Guid GetCompanyId()
    {
        if (Request.Headers.TryGetValue("X-Partner-Company-Id", out var values) &&
            Guid.TryParse(values.FirstOrDefault(), out var companyId))
        {
            return companyId;
        }

        throw new UserFriendlyException("缺少必要的企业上下文请求头 X-Partner-Company-Id。");
    }
}
