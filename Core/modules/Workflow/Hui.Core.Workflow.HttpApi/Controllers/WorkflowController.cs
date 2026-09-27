using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Workflow.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/workflow")]
public class WorkflowController(WorkflowService service) : AbpControllerBase
{
    [HttpPost("instances/start")]
    public Task<Guid> StartAsync(StartWorkflowInput input) => service.StartAsync(input, GetUserId());

    [HttpGet("tasks/my-pending")]
    public Task<PageResult<WorkflowTaskDto>> GetPendingAsync([FromQuery] WorkflowTaskQuery input) =>
        service.GetPendingAsync(input, GetUserId());

    [HttpGet("tasks/my-initiated")]
    public Task<PageResult<WorkflowInstanceDto>> GetInitiatedAsync([FromQuery] WorkflowTaskQuery input) =>
        service.GetInitiatedAsync(input, GetUserId());

    [HttpGet("tasks/my-completed")]
    public Task<PageResult<WorkflowTaskDto>> GetCompletedAsync([FromQuery] WorkflowTaskQuery input) =>
        service.GetCompletedAsync(input, GetUserId());

    [HttpPost("tasks/{id:guid}/approve")]
    public Task ApproveAsync(Guid id, HandleWorkflowTaskInput input) => service.ApproveAsync(id, input, GetUserId());

    [HttpPost("tasks/{id:guid}/reject")]
    public Task RejectAsync(Guid id, HandleWorkflowTaskInput input) => service.RejectAsync(id, input, GetUserId());

    [HttpPost("instances/{id:guid}/cancel")]
    public async Task<IActionResult> CancelAsync(Guid id)
    {
        await service.CancelAsync(id, GetUserId());
        return NoContent();
    }

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) ? id : throw new UnauthorizedAccessException();
    }
}
