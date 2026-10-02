using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/oa")]
public class OaSupplyAdminController(OaSupplyAdminService service) : BaseApiController
{
    [HttpGet("supplies")]
    public Task<ApiResponse<PageResult<OaSupplyAdminDto>>> GetSuppliesAsync([FromQuery] OaSupplyAdminQuery input) =>
        SuccessAsync(service.GetSuppliesAsync(GetOrgId(), input));

    [HttpPost("supplies/save")]
    public Task<ApiResponse<Guid>> SaveSupplyAsync(SaveOaSupplyInput input) =>
        SuccessAsync(service.SaveSupplyAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("supplies/{id:guid}/receive")]
    public Task<ApiResponse<object?>> ReceiveAsync(Guid id, ReceiveOaSupplyInput input) =>
        SuccessAsync(service.ReceiveAsync(GetOrgId(), GetUserId(), id, input));

    [HttpGet("supply-requests")]
    public Task<ApiResponse<PageResult<OaSupplyRequestAdminDto>>> GetRequestsAsync([FromQuery] OaSupplyRequestAdminQuery input) =>
        SuccessAsync(service.GetRequestsAsync(GetOrgId(), input));

    [HttpGet("supply-requests/{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaSupplyRequestAdminDto>>> GetRequestAsync(Guid id) =>
        SuccessOrNotFound(await service.GetRequestAsync(GetOrgId(), id));

    [HttpPost("supply-requests/{id:guid}/issue")]
    public Task<ApiResponse<object?>> IssueAsync(Guid id, IssueOaSupplyRequestInput input) =>
        SuccessAsync(service.IssueAsync(GetOrgId(), GetUserId(), id, input));

    [HttpGet("supply-flows")]
    public Task<ApiResponse<PageResult<OaSupplyFlowDto>>> GetFlowsAsync([FromQuery] OaSupplyFlowQuery input) =>
        SuccessAsync(service.GetFlowsAsync(GetOrgId(), input));

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() =>
        Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id)
            ? id
            : throw new UnauthorizedAccessException();
    private Guid ParseClaim(string type) =>
        Guid.TryParse(User.FindFirst(type)?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
