using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/oa/seals")]
public class OaSealAdminController(OaSealAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<OaSealAdminDto>>> GetListAsync([FromQuery] OaSealAdminQuery input) =>
        SuccessAsync(service.GetSealsAsync(GetOrgId(), input));

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveOaSealInput input) =>
        SuccessAsync(service.SaveSealAsync(GetOrgId(), GetUserId(), input));

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}

[Authorize]
[ApiController]
[Route("api/v1/admin/oa/seal-requests")]
public class OaSealRequestAdminController(OaSealAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<OaSealRequestAdminDto>>> GetListAsync([FromQuery] OaSealRequestAdminQuery input) =>
        SuccessAsync(service.GetRequestsAsync(GetOrgId(), input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaSealRequestAdminDto>>> GetAsync(Guid id) =>
        SuccessOrNotFound(await service.GetRequestAsync(GetOrgId(), id));

    [HttpPost("{id:guid}/execute")]
    public Task<ApiResponse<object?>> ExecuteAsync(Guid id, ExecuteOaSealRequestInput input) =>
        SuccessAsync(service.ExecuteAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
