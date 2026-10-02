using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.ERP.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/erp/contracts")]
public class ErpContractAdminController(ErpContractAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<ErpContractDto>>> GetListAsync([FromQuery] ErpContractQuery input) =>
        SuccessAsync(service.GetListAsync(GetOrgId(), input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpContractDto>>> GetAsync(Guid id) =>
        SuccessOrNotFound(await service.GetAsync(GetOrgId(), id));

    [HttpGet("{id:guid}/versions")]
    public Task<ApiResponse<List<ErpContractVersionDto>>> GetVersionsAsync(Guid id) =>
        SuccessAsync(service.GetVersionsAsync(GetOrgId(), id));

    [HttpPost]
    public Task<ApiResponse<Guid>> CreateAsync(CreateErpContractInput input) =>
        SuccessAsync(service.CreateAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("{id:guid}/versions")]
    public Task<ApiResponse<ErpContractVersionDto>> CreateVersionAsync(Guid id, CreateErpContractVersionInput input) =>
        SuccessAsync(service.CreateVersionAsync(GetOrgId(), GetUserId(), id, input));

    [HttpPost("{id:guid}/sign")]
    public Task<ApiResponse<object?>> SignAsync(Guid id, SignErpContractInput input) =>
        SuccessAsync(service.SignAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
