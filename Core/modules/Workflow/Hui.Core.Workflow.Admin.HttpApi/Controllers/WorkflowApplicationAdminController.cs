using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Workflow.Admin.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/workflow/applications")]
public class WorkflowApplicationAdminController(
    WorkflowApplicationAdminService service,
    WorkflowVersionDiffService versionDiffService) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<WorkflowApplicationDto>>> GetApplicationsAsync([FromQuery] WorkflowApplicationQuery input) =>
        SuccessAsync(service.GetApplicationsAsync(input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<WorkflowApplicationDto>>> GetApplicationAsync(Guid id)
    {
        var item = await service.GetApplicationAsync(id);
        return SuccessOrNotFound(item);
    }

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveApplicationAsync(SaveWorkflowApplicationInput input) =>
        SuccessAsync(service.SaveApplicationAsync(input, GetUserId()));

    [HttpGet("{id:guid}/draft")]
    public async Task<ActionResult<ApiResponse<WorkflowApplicationDraftDto>>> GetDraftAsync(Guid id)
    {
        var item = await service.GetDraftAsync(id);
        return SuccessOrNotFound(item);
    }

    [HttpPut("{id:guid}/draft")]
    public Task<ApiResponse<int>> SaveDraftAsync(Guid id, SaveWorkflowApplicationDraftInput input) =>
        SuccessAsync(service.SaveDraftAsync(id, input, GetUserId()));

    [HttpPost("{id:guid}/publish")]
    public Task<ApiResponse<PublishWorkflowApplicationResult>> PublishAsync(Guid id, PublishWorkflowApplicationInput input) =>
        SuccessAsync(service.PublishAsync(id, input, GetUserId()));

    [HttpPost("{id:guid}/validate")]
    public Task<ApiResponse<ValidateWorkflowApplicationResult>> ValidateAsync(Guid id, ValidateWorkflowApplicationInput input) =>
        SuccessAsync(service.ValidateAsync(id, input));

    [HttpPost("{id:guid}/preview")]
    public Task<ApiResponse<WorkflowApplicationPreviewDto>> PreviewAsync(Guid id, PreviewWorkflowApplicationInput input) =>
        SuccessAsync(service.PreviewAsync(id, input));

    [HttpGet("{id:guid}/versions")]
    public Task<ApiResponse<List<WorkflowApplicationVersionDto>>> GetVersionsAsync(Guid id) =>
        SuccessAsync(service.GetVersionsAsync(id));

    [HttpGet("{id:guid}/versions/{versionId:guid}")]
    public async Task<ActionResult<ApiResponse<WorkflowApplicationVersionDetailDto>>> GetVersionAsync(Guid id, Guid versionId)
    {
        var item = await service.GetVersionAsync(id, versionId);
        return SuccessOrNotFound(item);
    }

    [HttpGet("{id:guid}/versions/diff")]
    public Task<ApiResponse<WorkflowVersionDiffDto>> GetVersionDiffAsync(
        Guid id,
        [FromQuery] Guid fromVersionId,
        [FromQuery] Guid toVersionId) =>
        SuccessAsync(versionDiffService.GetDiffAsync(id, fromVersionId, toVersionId));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}

