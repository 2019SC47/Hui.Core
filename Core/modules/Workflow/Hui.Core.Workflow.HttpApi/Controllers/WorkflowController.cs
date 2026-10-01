using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Workflow.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/workflow")]
public class WorkflowController(WorkflowService service) : BaseApiController
{
    [HttpPost("instances/start")]
    public Task<ApiResponse<Guid>> StartAsync(StartWorkflowInput input) =>
        SuccessAsync(service.StartAsync(input, GetUserId()));

    [HttpGet("tasks/my-pending")]
    public Task<ApiResponse<PageResult<WorkflowTaskDto>>> GetPendingAsync([FromQuery] WorkflowTaskQuery input) =>
        SuccessAsync(service.GetPendingAsync(input, GetUserId()));

    [HttpGet("tasks/my-initiated")]
    public Task<ApiResponse<PageResult<WorkflowInstanceDto>>> GetInitiatedAsync([FromQuery] WorkflowTaskQuery input) =>
        SuccessAsync(service.GetInitiatedAsync(input, GetUserId()));

    [HttpGet("tasks/my-completed")]
    public Task<ApiResponse<PageResult<WorkflowTaskDto>>> GetCompletedAsync([FromQuery] WorkflowTaskQuery input) =>
        SuccessAsync(service.GetCompletedAsync(input, GetUserId()));

    [HttpPost("tasks/{id:guid}/approve")]
    public Task<ApiResponse<object?>> ApproveAsync(Guid id, HandleWorkflowTaskInput input) =>
        SuccessAsync(service.ApproveAsync(id, input, GetUserId()));

    [HttpPost("tasks/{id:guid}/reject")]
    public Task<ApiResponse<object?>> RejectAsync(Guid id, HandleWorkflowTaskInput input) =>
        SuccessAsync(service.RejectAsync(id, input, GetUserId()));

    [HttpPost("instances/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelAsync(Guid id) =>
        SuccessAsync(service.CancelAsync(id, GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) ? id : throw new UnauthorizedAccessException();
    }
}
