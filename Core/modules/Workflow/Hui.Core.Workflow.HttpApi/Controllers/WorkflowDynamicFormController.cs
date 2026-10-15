using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Workflow.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/workflow/forms")]
public class WorkflowDynamicFormController(WorkflowDynamicFormService service, IWorkflowRuntime runtime) : BaseApiController
{
    [HttpGet("applications")]
    public Task<ApiResponse<Hui.Core.Paging.PageResult<WorkflowDynamicFormApplicationDto>>> GetApplicationsAsync(
        [FromQuery] WorkflowDynamicFormApplicationQuery input) =>
        SuccessAsync(service.GetApplicationsAsync(input));

    [HttpGet("applications/{applicationId:guid}/context")]
    public Task<ApiResponse<WorkflowDynamicFormContextDto>> GetApplicationContextAsync(Guid applicationId) =>
        SuccessAsync(service.GetApplicationContextAsync(applicationId));

    [HttpPost("applications/{applicationId:guid}/validate")]
    public Task<ApiResponse<ValidateWorkflowDynamicFormResult>> ValidateAsync(
        Guid applicationId,
        ValidateWorkflowDynamicFormInput input) =>
        SuccessAsync(service.ValidateAsync(applicationId, input, GetUserId(), GetOrganizationId(), GetDepartmentId()));

    [HttpPost("records/{id:guid}/validate")]
    public Task<ApiResponse<ValidateWorkflowDynamicFormResult>> ValidateRecordAsync(
        Guid id,
        ValidateWorkflowDynamicFormInput input) =>
        SuccessAsync(service.ValidateRecordAsync(id, input, GetUserId()));

    [HttpPost("applications/{applicationId:guid}/records/save")]
    public Task<ApiResponse<Guid>> SaveRecordAsync(Guid applicationId, SaveWorkflowFormRecordInput input) =>
        SuccessAsync(service.SaveRecordAsync(applicationId, input, GetUserId(), GetOrganizationId(), GetDepartmentId()));

    [HttpGet("records/my-drafts")]
    public Task<ApiResponse<Hui.Core.Paging.PageResult<WorkflowFormRecordListItemDto>>> GetMyDraftsAsync(
        [FromQuery] WorkflowFormRecordQuery input) =>
        SuccessAsync(service.GetMyDraftsAsync(input, GetUserId()));

    [HttpPost("records/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelRecordAsync(Guid id, CancelWorkflowFormRecordInput input) =>
        SuccessAsync(service.CancelRecordAsync(id, input, GetUserId()));


    [HttpPost("records/{id:guid}/submit")]
    public Task<ApiResponse<WorkflowStartResult>> SubmitRecordAsync(Guid id, SubmitWorkflowFormRecordInput input) =>
        SuccessAsync(runtime.StartDynamicFormAsync(new StartWorkflowDynamicFormInput
        {
            RecordId = id,
            StarterId = GetUserId(),
            CommandId = input.CommandId,
            ExpectedRevision = input.ExpectedRevision
        }));

    [HttpPost("records/{id:guid}/resubmit")]
    public Task<ApiResponse<WorkflowStartResult>> ResubmitRecordAsync(Guid id, ResubmitWorkflowFormRecordInput input) =>
        SuccessAsync(runtime.ResumeDynamicFormAsync(new ResumeWorkflowDynamicFormInput
        {
            RecordId = id,
            StarterId = GetUserId(),
            ExpectedRevision = input.ExpectedRevision
        }));

    [HttpGet("records/{id:guid}/context")]
    public Task<ApiResponse<WorkflowFormRecordEditContextDto>> GetRecordContextAsync(Guid id) =>
        SuccessAsync(service.GetRecordContextAsync(id, GetUserId()));

    [HttpGet("records/{id:guid}/workflow-context")]
    public Task<ApiResponse<WorkflowFormRecordEditContextDto>> GetWorkflowRecordContextAsync(Guid id) =>
        SuccessAsync(service.GetWorkflowRecordContextAsync(id, GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) ? id : throw new UnauthorizedAccessException();
    }

    private Guid? GetOrganizationId()
    {
        var value = User.FindFirst("OrgId")?.Value;
        return Guid.TryParse(value, out var id) ? id : null;
    }

    private Guid? GetDepartmentId()
    {
        var value = User.FindFirst("DeptId")?.Value;
        return Guid.TryParse(value, out var id) ? id : null;
    }
}

