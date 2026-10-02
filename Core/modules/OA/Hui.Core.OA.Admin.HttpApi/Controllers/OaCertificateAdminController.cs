using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/oa/certificates")]
public class OaCertificateAdminController(OaCertificateAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<OaCertificateAdminDto>>> GetListAsync([FromQuery] OaCertificateAdminQuery input) =>
        SuccessAsync(service.GetListAsync(GetOrgId(), input));

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveOaCertificateInput input) =>
        SuccessAsync(service.SaveAsync(GetOrgId(), GetUserId(), input));

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
