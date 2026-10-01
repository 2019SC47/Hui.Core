using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Workflow.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/workflow/routes")]
public class WorkflowRouteAdminController(WorkflowRouteAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<WorkflowRouteDto>>> GetRoutesAsync([FromQuery] WorkflowRouteQuery input) =>
        SuccessAsync(service.GetRoutesAsync(input));

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveRouteAsync(SaveWorkflowRouteInput input) =>
        SuccessAsync(service.SaveRouteAsync(input, GetUserId()));

    [HttpDelete("{id:guid}")]
    public Task<ApiResponse<object?>> DeleteRouteAsync(Guid id) => SuccessAsync(service.DeleteRouteAsync(id));

    [HttpPost("resolve-preview")]
    public Task<ApiResponse<ResolveWorkflowRoutePreviewResult>> ResolvePreviewAsync(ResolveWorkflowRoutePreviewInput input) =>
        SuccessAsync(service.ResolvePreviewAsync(input));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}

