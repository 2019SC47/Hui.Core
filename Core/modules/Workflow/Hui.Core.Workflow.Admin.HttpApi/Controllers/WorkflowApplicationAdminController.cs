using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Workflow.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/workflow/applications")]
public class WorkflowApplicationAdminController(
    WorkflowApplicationAdminService service,
    WorkflowVersionDiffService versionDiffService) : AbpControllerBase
{
    [HttpGet]
    public Task<PageResult<WorkflowApplicationDto>> GetApplicationsAsync([FromQuery] WorkflowApplicationQuery input) =>
        service.GetApplicationsAsync(input);

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<WorkflowApplicationDto>> GetApplicationAsync(Guid id)
    {
        var item = await service.GetApplicationAsync(id);
        return item == null ? NotFound() : Ok(item);
    }

    [HttpPost("save")]
    public Task<Guid> SaveApplicationAsync(SaveWorkflowApplicationInput input) =>
        service.SaveApplicationAsync(input, GetUserId());

    [HttpGet("{id:guid}/draft")]
    public async Task<ActionResult<WorkflowApplicationDraftDto>> GetDraftAsync(Guid id)
    {
        var item = await service.GetDraftAsync(id);
        return item == null ? NotFound() : Ok(item);
    }

    [HttpPut("{id:guid}/draft")]
    public Task<int> SaveDraftAsync(Guid id, SaveWorkflowApplicationDraftInput input) =>
        service.SaveDraftAsync(id, input, GetUserId());

    [HttpPost("{id:guid}/publish")]
    public Task<PublishWorkflowApplicationResult> PublishAsync(Guid id, PublishWorkflowApplicationInput input) =>
        service.PublishAsync(id, input, GetUserId());

    [HttpPost("{id:guid}/validate")]
    public Task<ValidateWorkflowApplicationResult> ValidateAsync(Guid id, ValidateWorkflowApplicationInput input) =>
        service.ValidateAsync(id, input);

    [HttpPost("{id:guid}/preview")]
    public Task<WorkflowApplicationPreviewDto> PreviewAsync(Guid id, PreviewWorkflowApplicationInput input) =>
        service.PreviewAsync(id, input);

    [HttpGet("{id:guid}/versions")]
    public Task<List<WorkflowApplicationVersionDto>> GetVersionsAsync(Guid id) => service.GetVersionsAsync(id);

    [HttpGet("{id:guid}/versions/{versionId:guid}")]
    public async Task<ActionResult<WorkflowApplicationVersionDetailDto>> GetVersionAsync(Guid id, Guid versionId)
    {
        var item = await service.GetVersionAsync(id, versionId);
        return item == null ? NotFound() : Ok(item);
    }

    [HttpGet("{id:guid}/versions/diff")]
    public Task<WorkflowVersionDiffDto> GetVersionDiffAsync(
        Guid id,
        [FromQuery] Guid fromVersionId,
        [FromQuery] Guid toVersionId) =>
        versionDiffService.GetDiffAsync(id, fromVersionId, toVersionId);

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}

