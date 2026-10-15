using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.ERP.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/erp/purchase-orders")]
public sealed class ErpPurchaseAssistantAdminController(ErpPurchaseAssistantAppService service) : BaseApiController
{
    [HttpPost("{id:guid}/assistant")]
    [AlternativePermission(ErpPurchaseAssistantAppService.PermissionCode)]
    [RequestSizeLimit(8192)]
    public async Task<ActionResult<ApiResponse<ErpPurchaseAssistantResultDto>>> AskAsync(
        Guid id, AskErpPurchaseAssistantInput input, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var userId)
            || !Guid.TryParse(User.FindFirst("OrgId")?.Value, out var orgId))
            return Unauthorized(ApiResponse<ErpPurchaseAssistantResultDto>.Fail("请重新登录后操作。", ApiResponseCodes.Unauthorized));
        if (!string.Equals(User.FindFirst("Platform")?.Value, "internal", StringComparison.OrdinalIgnoreCase))
            return StatusCode(403, ApiResponse<ErpPurchaseAssistantResultDto>.Fail("请使用内部平台的采购身份。", ApiResponseCodes.Forbidden));
        return Success(await service.AskAsync(userId, orgId, id, input, cancellationToken));
    }
}
