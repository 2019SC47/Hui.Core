using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.ERP.Controllers;

[ApiController]
[Authorize]
[Route("api/v2/erp/dashboard")]
public sealed class ErpDashboardController(ErpDashboardService service) : BaseApiController
{
    [HttpGet("executive")]
    public Task<ApiResponse<ExecutiveSnapshotDto>> GetExecutiveAsync() =>
        SuccessAsync(service.GetExecutiveAsync(GetOrgId(), GetUserId()));

    [HttpGet("supply-chain")]
    public Task<ApiResponse<SupplyChainSnapshotDto>> GetSupplyChainAsync() =>
        SuccessAsync(service.GetSupplyChainAsync(GetOrgId(), GetUserId()));

    private Guid GetOrgId()
    {
        var value = User.FindFirst("OrgId")?.Value;
        return Guid.TryParse(value, out var orgId) ? orgId : throw new UnauthorizedAccessException();
    }

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
