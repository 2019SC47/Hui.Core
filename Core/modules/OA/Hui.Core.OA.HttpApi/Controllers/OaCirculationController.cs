using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/oa/circulations")]
public class OaCirculationController(OaCirculationService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<OaCirculationDto>>> GetListAsync([FromQuery] OaCirculationQuery input) =>
        SuccessAsync(service.GetListAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaCirculationDto>>> GetAsync(Guid id) =>
        SuccessOrNotFound(await service.GetAsync(GetOrgId(), GetUserId(), id));

    [HttpPost("{id:guid}/acknowledge")]
    public Task<ApiResponse<object?>> AcknowledgeAsync(Guid id, AcknowledgeOaCirculationInput input) =>
        SuccessAsync(service.AcknowledgeAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
