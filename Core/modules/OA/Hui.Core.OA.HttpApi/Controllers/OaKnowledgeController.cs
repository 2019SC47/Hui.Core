using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/oa/knowledge-documents")]
public class OaKnowledgeController(OaKnowledgeService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<OaKnowledgeDocumentDto>>> GetDocumentsAsync([FromQuery] OaKnowledgeDocumentQuery input) =>
        SuccessAsync(service.GetDocumentsAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaKnowledgeDocumentDto>>> GetDocumentAsync(Guid id)
    {
        var item = await service.GetDocumentAsync(GetOrgId(), GetUserId(), id);
        return SuccessOrNotFound(item);
    }

    [HttpPost]
    public Task<ApiResponse<Guid>> CreateDocumentAsync(CreateOaKnowledgeDocumentInput input) =>
        SuccessAsync(service.CreateDocumentAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("{id:guid}/versions")]
    public Task<ApiResponse<PageResult<OaKnowledgeVersionDto>>> GetVersionsAsync(
        Guid id,
        [FromQuery] OaKnowledgeVersionQuery input) =>
        SuccessAsync(service.GetVersionsAsync(GetOrgId(), GetUserId(), id, input));

    [HttpPost("{id:guid}/versions")]
    public Task<ApiResponse<OaKnowledgeVersionDto>> CreateVersionAsync(Guid id, CreateOaKnowledgeVersionInput input) =>
        SuccessAsync(service.CreateVersionAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => ParseClaim("OrgId");

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) ? id : throw new UnauthorizedAccessException();
    }

    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id)
        ? id
        : throw new UnauthorizedAccessException();
}
