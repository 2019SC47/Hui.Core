using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.CRM.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/crm")]
public class CrmLeadAdminController(ICrmLeadAdminService service) : BaseApiController
{
    [HttpGet("leads")]
    public Task<ApiResponse<PageResult<CrmLeadDto>>> GetLeadsAsync([FromQuery] CrmLeadQuery input) =>
        SuccessAsync(service.GetLeadsAsync(GetOrgId(), input));

    [HttpGet("leads/{id:guid}")]
    public async Task<ActionResult<ApiResponse<CrmLeadDto>>> GetLeadAsync(Guid id) =>
        SuccessOrNotFound(await service.GetLeadAsync(GetOrgId(), id));

    [HttpPost("leads/save")]
    public Task<ApiResponse<CrmLeadSaveResult>> SaveLeadAsync(SaveCrmLeadInput input) =>
        SuccessAsync(service.SaveLeadAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("owners/options")]
    public Task<ApiResponse<PageResult<CrmOwnerDto>>> GetOwnersAsync([FromQuery] CrmOwnerQuery input) =>
        SuccessAsync(service.GetOwnersAsync(GetOrgId(), input));

    [HttpGet("leads/{id:guid}/activities")]
    public Task<ApiResponse<PageResult<CrmActivityDto>>> GetActivitiesAsync(Guid id, [FromQuery] PageRequest input) =>
        SuccessAsync(service.GetActivitiesAsync(GetOrgId(), id, input));

    [HttpPost("leads/{id:guid}/activities")]
    public Task<ApiResponse<CrmActivityResult>> AddActivityAsync(Guid id, AddCrmActivityInput input) =>
        SuccessAsync(service.AddActivityAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
