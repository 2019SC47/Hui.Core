using Hui.Core.HttpApi;
using Hui.Core.Paging;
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
        var userId = GetUserId();
        var view = await runtime.GetInstanceViewAsync(id, userId);
        return SuccessOrNotFound(view);
    }

    [HttpGet("{id:guid}/timeline")]
    public async Task<ActionResult<ApiResponse<List<WorkflowTimelineItem>>>> GetTimelineAsync(Guid id)
    {
        var userId = GetUserId();
        var list = await runtime.GetTimelineAsync(id, userId);
        return Success(list);
    }

    private Guid GetUserId()
    {
        var userIdValue = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(userIdValue, out var userId) ? userId : throw new UnauthorizedAccessException();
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

    [HttpPost("{id:guid}/terminate")]
    public Task<ApiResponse<object?>> TerminateAsync(Guid id, TerminateWorkflowInstanceInput input) =>
        SuccessAsync(runtime.TerminateInstanceAsync(id, GetUserId(), input.Comment));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<WorkflowInstanceView>>> GetDetailAsync(Guid id)
    {
        var userId = GetUserId();
        var view = await runtime.GetInstanceViewAsync(id, userId);
        return SuccessOrNotFound(view);
    }

    [HttpGet("{id:guid}/timeline")]
    public async Task<ActionResult<ApiResponse<List<WorkflowTimelineItem>>>> GetTimelineAsync(Guid id)
    {
        var userId = GetUserId();
        var list = await runtime.GetTimelineAsync(id, userId);
        return Success(list);
    }

    private Guid GetUserId()
    {
        var userIdValue = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(userIdValue, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
