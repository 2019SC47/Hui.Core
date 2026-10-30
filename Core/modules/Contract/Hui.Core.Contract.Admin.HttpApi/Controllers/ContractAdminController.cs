using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Contract.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/contract")]
public sealed class ContractAdminController(IContractAdminService service) : BaseApiController
{
    [HttpGet("contracts")]
    public Task<ApiResponse<PageResult<ContractDto>>> GetContractsAsync([FromQuery] ContractQuery input) =>
        SuccessAsync(service.GetContractsAsync(GetOrgId(), input));

    [HttpGet("contracts/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ContractDetailDto>>> GetContractAsync(Guid id) =>
        SuccessOrNotFound(await service.GetContractAsync(GetOrgId(), id));

    [HttpPost("contracts/{id:guid}/versions/{versionId:guid}/attachments/save")]
    public Task<ApiResponse<bool>> SaveVersionAttachmentsAsync(Guid id, Guid versionId, [FromBody] SaveVersionAttachmentsInput input) =>
        SuccessAsync(SaveAndReturnTrueAsync(id, versionId, input));

    [HttpGet("contracts/{id:guid}/grants")]
    public Task<ApiResponse<PageResult<ContractGrantDto>>> GetGrantsAsync(Guid id, [FromQuery] ContractGrantQuery input) =>
        SuccessAsync(service.GetGrantsAsync(GetOrgId(), id, input));

    [HttpPost("contracts/{id:guid}/grants/save")]
    public Task<ApiResponse<ContractGrantCommandResult>> SaveGrantAsync(Guid id, [FromBody] SaveContractGrantInput input) =>
        SuccessAsync(service.SaveGrantAsync(GetOrgId(), GetUserId(), id, input));

    [HttpPost("contracts/{id:guid}/grants/revoke")]
    public Task<ApiResponse<bool>> RevokeGrantAsync(Guid id, [FromBody] RevokeContractGrantInput input) =>
        SuccessAsync(RevokeAndReturnTrueAsync(id, input));

    private async Task<bool> SaveAndReturnTrueAsync(Guid id, Guid versionId, SaveVersionAttachmentsInput input)
    {
        await service.SaveVersionAttachmentsAsync(GetOrgId(), GetUserId(), id, versionId, input);
        return true;
    }

    private async Task<bool> RevokeAndReturnTrueAsync(Guid id, RevokeContractGrantInput input)
    {
        await service.RevokeGrantAsync(GetOrgId(), GetUserId(), id, input);
        return true;
    }

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
