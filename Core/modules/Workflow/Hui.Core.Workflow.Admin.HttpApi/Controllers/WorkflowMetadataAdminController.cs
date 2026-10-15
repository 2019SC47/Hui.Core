using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Workflow.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/workflow/metadata")]
public class WorkflowMetadataAdminController(WorkflowDesignerMetadataService service) : BaseApiController
{
    [HttpPost("users/lookup")]
    [RequestSizeLimit(16384)]
    public Task<ApiResponse<IReadOnlyList<WorkflowUserReferenceDto>>> LookupUsersAsync([FromBody] Guid[] ids,
        CancellationToken cancellationToken) => SuccessAsync(service.LookupUsersAsync(ids, cancellationToken));

    [HttpGet]
    public ApiResponse<WorkflowDesignerMetadataDto> GetMetadata() => Success(service.GetMetadata());

    [HttpGet("business-contracts/{bizType}")]
    public ApiResponse<WorkflowBusinessContract> GetBusinessContract(string bizType) => Success(service.GetBusinessContract(bizType));

    [HttpPost("data-sources/{code}/query")]
    public Task<ApiResponse<IReadOnlyList<WorkflowDataSourceItem>>> QueryDataSourceAsync(
        string code,
        WorkflowDataSourceQuery input,
        CancellationToken cancellationToken) =>
        SuccessAsync(service.QueryDataSourceAsync(code, input, new WorkflowDataSourceContext
        {
            UserId = GetUserId(),
            OrganizationId = GetOrganizationId()
        }, cancellationToken));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }

    private Guid? GetOrganizationId()
    {
        var value = User.FindFirst("OrgId")?.Value;
        return Guid.TryParse(value, out var orgId) ? orgId : null;
    }
}

