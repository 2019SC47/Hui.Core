using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Workflow.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/workflow/metadata")]
public class WorkflowMetadataAdminController(WorkflowDesignerMetadataService service) : AbpControllerBase
{
    [HttpGet]
    public WorkflowDesignerMetadataDto GetMetadata() => service.GetMetadata();

    [HttpGet("business-contracts/{bizType}")]
    public WorkflowBusinessContract GetBusinessContract(string bizType) => service.GetBusinessContract(bizType);

    [HttpPost("data-sources/{code}/query")]
    public Task<IReadOnlyList<WorkflowDataSourceItem>> QueryDataSourceAsync(
        string code,
        WorkflowDataSourceQuery input,
        CancellationToken cancellationToken) =>
        service.QueryDataSourceAsync(code, input, new WorkflowDataSourceContext
        {
            UserId = GetUserId(),
            OrganizationId = GetOrganizationId()
        }, cancellationToken);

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

