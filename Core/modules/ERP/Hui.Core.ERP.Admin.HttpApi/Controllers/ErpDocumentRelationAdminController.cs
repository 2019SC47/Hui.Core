using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.ERP.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/erp/documents")]
public sealed class ErpDocumentRelationAdminController(
    ErpDocumentRelationQueryService service) : BaseApiController
{
    [HttpGet("conversion-rules")]
    public Task<ApiResponse<List<ErpConversionRuleDto>>> GetConversionRulesAsync(
        [FromQuery] string? sourceType,
        [FromQuery] string? targetType) =>
        SuccessAsync(service.GetConversionRulesAsync(sourceType, targetType));


    [HttpGet("{type}/{id:guid}/relations")]
    public Task<ApiResponse<ErpDocumentRelationGraphDto>> GetRelationsAsync(
        string type,
        Guid id,
        [FromQuery] ErpDocumentRelationQuery input) =>
        SuccessAsync(service.GetAsync(GetOrgId(), type, id, input));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id)
        ? id : throw new UnauthorizedAccessException();
}
