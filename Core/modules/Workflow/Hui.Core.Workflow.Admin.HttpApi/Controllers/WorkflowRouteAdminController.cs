using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Workflow.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/workflow/routes")]
public class WorkflowRouteAdminController(WorkflowRouteAdminService service) : AbpControllerBase
{
    [HttpGet]
    public Task<PageResult<WorkflowRouteDto>> GetRoutesAsync([FromQuery] WorkflowRouteQuery input) =>
        service.GetRoutesAsync(input);

    [HttpPost("save")]
    public Task<Guid> SaveRouteAsync(SaveWorkflowRouteInput input) => service.SaveRouteAsync(input, GetUserId());

    [HttpDelete("{id:guid}")]
    public Task DeleteRouteAsync(Guid id) => service.DeleteRouteAsync(id);

    [HttpPost("resolve-preview")]
    public Task<ResolveWorkflowRoutePreviewResult> ResolvePreviewAsync(ResolveWorkflowRoutePreviewInput input) =>
        service.ResolvePreviewAsync(input);

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}

