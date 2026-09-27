using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Workflow.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/workflow/forms")]
public class WorkflowDynamicFormController(WorkflowDynamicFormService service) : AbpControllerBase
{
    [HttpGet("applications/{applicationId:guid}/context")]
    public Task<WorkflowDynamicFormContextDto> GetApplicationContextAsync(Guid applicationId) =>
        service.GetApplicationContextAsync(applicationId);

    [HttpPost("applications/{applicationId:guid}/validate")]
    public Task<ValidateWorkflowDynamicFormResult> ValidateAsync(
        Guid applicationId,
        ValidateWorkflowDynamicFormInput input) =>
        service.ValidateAsync(applicationId, input, GetUserId(), GetOrganizationId(), GetDepartmentId());

    [HttpPost("applications/{applicationId:guid}/records/save")]
    public Task<Guid> SaveRecordAsync(Guid applicationId, SaveWorkflowFormRecordInput input) =>
        service.SaveRecordAsync(applicationId, input, GetUserId(), GetOrganizationId(), GetDepartmentId());

    [HttpGet("records/{id:guid}/context")]
    public Task<WorkflowFormRecordEditContextDto> GetRecordContextAsync(Guid id) =>
        service.GetRecordContextAsync(id, GetUserId());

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

