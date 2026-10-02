using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Workflow.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/workflow")]
public class WorkflowAdminController(WorkflowAdminService service) : BaseApiController
{
    [HttpGet("models")]
    public Task<ApiResponse<PageResult<WorkflowModelDto>>> GetModelsAsync([FromQuery] WorkflowModelQuery input) =>
        SuccessAsync(service.GetModelsAsync(input));

    [HttpGet("models/{id:guid}")]
    public async Task<ActionResult<ApiResponse<WorkflowModelDto>>> GetModelAsync(Guid id)
    {
        var model = await service.GetModelAsync(id);
        return SuccessOrNotFound(model);
    }

    [HttpPost("models/draft")]
    public Task<ApiResponse<Guid>> SaveDraftAsync(SaveWorkflowModelDraftInput input) =>
        SuccessAsync(service.SaveDraftAsync(input, GetUserId()));

    [HttpPost("models/{id:guid}/publish")]
    public async Task<ApiResponse<object>> PublishAsync(Guid id) =>
        Success<object>(new { version = await service.PublishAsync(id, GetUserId()) });

    [HttpGet("legacy-instances")]
    public Task<ApiResponse<PageResult<WorkflowInstanceAdminDto>>> GetInstancesAsync([FromQuery] WorkflowInstanceAdminQuery input) =>
        SuccessAsync(service.GetInstancesAsync(input));

    [HttpPost("instances/{id:guid}/terminate")]
    public Task<ApiResponse<object?>> TerminateAsync(Guid id, TerminateWorkflowInstanceInput input) =>
        SuccessAsync(service.TerminateAsync(id, input.Comment, GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) ? id : throw new UnauthorizedAccessException();
    }
}
