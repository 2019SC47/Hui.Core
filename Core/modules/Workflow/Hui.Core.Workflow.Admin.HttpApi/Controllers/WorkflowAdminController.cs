using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Workflow.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/workflow")]
public class WorkflowAdminController(WorkflowAdminService service) : AbpControllerBase
{
    [HttpGet("models")]
    public Task<PageResult<WorkflowModelDto>> GetModelsAsync([FromQuery] WorkflowModelQuery input) => service.GetModelsAsync(input);

    [HttpGet("models/{id:guid}")]
    public async Task<ActionResult<WorkflowModelDto>> GetModelAsync(Guid id)
    {
        var model = await service.GetModelAsync(id);
        return model == null ? NotFound() : Ok(model);
    }

    [HttpPost("models/draft")]
    public Task<Guid> SaveDraftAsync(SaveWorkflowModelDraftInput input) => service.SaveDraftAsync(input, GetUserId());

    [HttpPost("models/{id:guid}/publish")]
    public async Task<object> PublishAsync(Guid id) => new { version = await service.PublishAsync(id, GetUserId()) };

    [HttpGet("instances")]
    public Task<PageResult<WorkflowInstanceAdminDto>> GetInstancesAsync([FromQuery] WorkflowInstanceAdminQuery input) =>
        service.GetInstancesAsync(input);

    [HttpPost("instances/{id:guid}/terminate")]
    public Task TerminateAsync(Guid id, TerminateWorkflowInstanceInput input) =>
        service.TerminateAsync(id, input.Comment, GetUserId());

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) ? id : throw new UnauthorizedAccessException();
    }
}
