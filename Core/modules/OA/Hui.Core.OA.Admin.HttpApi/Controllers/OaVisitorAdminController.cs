using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/oa/visitors")]
public class OaVisitorAdminController(OaVisitorAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<OaVisitorAdminDto>>> GetListAsync([FromQuery] OaVisitorAdminQuery input) =>
        SuccessAsync(service.GetListAsync(GetOrgId(), input));

    [HttpPost("{id:guid}/arrive")]
    public Task<ApiResponse<object?>> ArriveAsync(Guid id, ConfirmOaVisitorVisitInput input) =>
        SuccessAsync(service.ArriveAsync(GetOrgId(), GetUserId(), id, input));

    [HttpPost("{id:guid}/leave")]
    public Task<ApiResponse<object?>> LeaveAsync(Guid id, ConfirmOaVisitorVisitInput input) =>
        SuccessAsync(service.LeaveAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
