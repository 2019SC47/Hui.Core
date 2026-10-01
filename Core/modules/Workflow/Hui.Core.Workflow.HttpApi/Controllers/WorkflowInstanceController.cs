using Hui.Core.HttpApi;
using Hui.Core.Workflow;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Workflow.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/workflow/instances")]
public class WorkflowInstanceController(IWorkflowRuntime runtime) : BaseApiController
{
    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<WorkflowInstanceView>>> GetAsync(Guid id)
    {
        var userIdValue = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        if (!Guid.TryParse(userIdValue, out var userId)) return Unauthorized();
        var view = await runtime.GetInstanceViewAsync(id, userId);
        return SuccessOrNotFound(view);
    }
}

[Authorize]
[ApiController]
[Route("api/v1/admin/workflow/instances")]
public class WorkflowInstanceMonitorController(IWorkflowRuntime runtime) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<WorkflowInstanceMonitorView>>> GetListAsync([FromQuery] WorkflowInstanceMonitorQuery input) =>
        SuccessAsync(runtime.GetMonitorListAsync(input));
}
