using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/oa/official-documents")]
public class OaOfficialDocumentAdminController(OaOfficialDocumentAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<OaOfficialDocumentAdminDto>>> GetListAsync([FromQuery] OaOfficialDocumentAdminQuery input) =>
        SuccessAsync(service.GetListAsync(GetOrgId(), input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaOfficialDocumentAdminDto>>> GetAsync(Guid id) =>
        SuccessOrNotFound(await service.GetAsync(GetOrgId(), id));

    [HttpGet("{id:guid}/revisions")]
    public Task<ApiResponse<List<OaOfficialRevisionDto>>> GetRevisionsAsync(Guid id) =>
        SuccessAsync(service.GetRevisionsAsync(GetOrgId(), id));

    [HttpPost]
    public Task<ApiResponse<Guid>> CreateAsync(CreateOaOfficialDocumentInput input) =>
        SuccessAsync(service.CreateAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("{id:guid}/revisions")]
    public Task<ApiResponse<OaOfficialRevisionDto>> CreateRevisionAsync(Guid id, CreateOaOfficialRevisionInput input) =>
        SuccessAsync(service.CreateRevisionAsync(GetOrgId(), GetUserId(), id, input));

    [HttpPost("{id:guid}/issue")]
    public Task<ApiResponse<object?>> IssueAsync(Guid id, IssueOaOfficialDocumentInput input) =>
        SuccessAsync(service.IssueAsync(GetOrgId(), GetUserId(), id, input));

    [HttpPost("{id:guid}/archive")]
    public Task<ApiResponse<object?>> ArchiveAsync(Guid id, ArchiveOaOfficialDocumentInput input) =>
        SuccessAsync(service.ArchiveAsync(GetOrgId(), GetUserId(), id, input));

    [HttpPost("{id:guid}/circulations")]
    public Task<ApiResponse<Guid>> CreateCirculationAsync(Guid id, CreateOaCirculationInput input) =>
        SuccessAsync(service.CreateCirculationAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
