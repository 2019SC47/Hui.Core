using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace Hui.Core.Workflow.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/workflow")]
public class WorkflowController(WorkflowService service, IWorkflowRuntime runtime) : BaseApiController
{
    [HttpPost("instances/start")]
    public Task<ApiResponse<Guid>> StartAsync(StartWorkflowInput input) =>
        SuccessAsync(service.StartAsync(input, GetUserId()));

    [HttpGet("tasks/my-pending")]
    public Task<ApiResponse<PageResult<WorkflowTaskDto>>> GetPendingAsync([FromQuery] WorkflowTaskQuery input) =>
        SuccessAsync(service.GetPendingAsync(input, GetUserId()));

    [HttpGet("tasks/my-initiated")]
    [HttpGet("instances/my-initiated")]
    public Task<ApiResponse<PageResult<WorkflowInstanceDto>>> GetInitiatedAsync([FromQuery] WorkflowTaskQuery input) =>
        SuccessAsync(service.GetInitiatedAsync(input, GetUserId()));

    [HttpGet("tasks/my-completed")]
    public Task<ApiResponse<PageResult<WorkflowTaskDto>>> GetCompletedAsync([FromQuery] WorkflowTaskQuery input) =>
        SuccessAsync(service.GetCompletedAsync(input, GetUserId()));

    [HttpPost("tasks/{id:guid}/approve")]
    public async Task<ApiResponse<object?>> ApproveAsync(Guid id, HandleWorkflowTaskInput input)
    {
        if (await service.IsV2TaskAsync(id))
        {
            await runtime.ApproveTaskAsync(id, GetUserId(), input.Comment);
            return Success<object?>(null);
        }
        await service.ApproveAsync(id, input, GetUserId());
        return Success<object?>(null);
    }

    [HttpPost("tasks/{id:guid}/reject")]
    public async Task<ApiResponse<object?>> RejectAsync(Guid id, HandleWorkflowTaskInput input)
    {
        if (await service.IsV2TaskAsync(id))
        {
            await runtime.RejectTaskAsync(id, GetUserId(), input.Comment);
            return Success<object?>(null);
        }
        await service.RejectAsync(id, input, GetUserId());
        return Success<object?>(null);
    }

    [HttpPost("tasks/{id:guid}/return-to-starter")]
    public async Task<ApiResponse<object?>> ReturnToStarterAsync(Guid id, HandleWorkflowTaskInput input)
    {
        if (!await service.IsV2TaskAsync(id))
            throw new Volo.Abp.UserFriendlyException("当前流程版本不支持退回发起人修改。");
        await runtime.ReturnTaskToStarterAsync(id, GetUserId(), input.Comment);
        return Success<object?>(null);
    }

    [HttpPost("instances/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelAsync(
        Guid id,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] CancelWorkflowInput? input = null) =>
        SuccessAsync(service.CancelAsync(id, GetUserId(), input?.Comment));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) ? id : throw new UnauthorizedAccessException();
    }
}
