using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Workflow.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/workflow/forms")]
public class WorkflowDynamicFormController(WorkflowDynamicFormService service) : BaseApiController
{
    [HttpGet("applications/{applicationId:guid}/context")]
    public Task<ApiResponse<WorkflowDynamicFormContextDto>> GetApplicationContextAsync(Guid applicationId) =>
        SuccessAsync(service.GetApplicationContextAsync(applicationId));

    [HttpPost("applications/{applicationId:guid}/validate")]
    public Task<ApiResponse<ValidateWorkflowDynamicFormResult>> ValidateAsync(
        Guid applicationId,
        ValidateWorkflowDynamicFormInput input) =>
        SuccessAsync(service.ValidateAsync(applicationId, input, GetUserId(), GetOrganizationId(), GetDepartmentId()));

    [HttpPost("applications/{applicationId:guid}/records/save")]
    public Task<ApiResponse<Guid>> SaveRecordAsync(Guid applicationId, SaveWorkflowFormRecordInput input) =>
        SuccessAsync(service.SaveRecordAsync(applicationId, input, GetUserId(), GetOrganizationId(), GetDepartmentId()));

    [HttpGet("records/{id:guid}/context")]
    public Task<ApiResponse<WorkflowFormRecordEditContextDto>> GetRecordContextAsync(Guid id) =>
        SuccessAsync(service.GetRecordContextAsync(id, GetUserId()));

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

