using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.HRM.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/hrm")]
public class HrmAdminController(IHrmAdminService service) : BaseApiController
{
    [HttpGet("employees")]
    public Task<ApiResponse<PageResult<HrmEmployeeDto>>> GetEmployeesAsync([FromQuery] HrmEmployeeQuery input) =>
        SuccessAsync(service.GetEmployeesAsync(GetOrgId(), input));

    [HttpGet("employees/options")]
    public Task<ApiResponse<PageResult<HrmEmployeeDto>>> GetEmployeeOptionsAsync([FromQuery] HrmEmployeeOptionQuery input) =>
        SuccessAsync(service.GetEmployeeOptionsAsync(GetOrgId(), input));

    [HttpGet("employees/{id:guid}")]
    public async Task<ActionResult<ApiResponse<HrmEmployeeDetailDto>>> GetEmployeeAsync(Guid id) =>
        SuccessOrNotFound(await service.GetEmployeeAsync(GetOrgId(), id));

    [HttpGet("departments")]
    public Task<ApiResponse<List<HrmDepartmentDto>>> GetDepartmentsAsync() =>
        SuccessAsync(service.GetDepartmentsAsync(GetOrgId()));

    [HttpGet("employees/{id:guid}/assignments")]
    public Task<ApiResponse<PageResult<HrmAssignmentDto>>> GetAssignmentsAsync(Guid id, [FromQuery] HrmAssignmentQuery input) =>
        SuccessAsync(service.GetAssignmentsAsync(GetOrgId(), id, input));

    [HttpPost("assignments/save")]
    public Task<ApiResponse<HrmCommandResult>> SaveAssignmentAsync(SaveHrmAssignmentInput input) =>
        SuccessAsync(service.SaveAssignmentAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("assignments/{id:guid}/activate")]
    public Task<ApiResponse<HrmCommandResult>> ActivateAssignmentAsync(Guid id, ActivateHrmAssignmentInput input) =>
        SuccessAsync(service.ActivateAssignmentAsync(GetOrgId(), GetUserId(), id, input));

    [HttpGet("employees/{id:guid}/contracts")]
    public Task<ApiResponse<PageResult<HrmContractDto>>> GetContractsAsync(Guid id, [FromQuery] HrmContractQuery input) =>
        SuccessAsync(service.GetContractsAsync(GetOrgId(), id, input));

    [HttpGet("contracts/{id:guid}")]
    public async Task<ActionResult<ApiResponse<HrmContractDto>>> GetContractAsync(Guid id) =>
        SuccessOrNotFound(await service.GetContractAsync(GetOrgId(), id));

    [HttpPost("contracts/save")]
    public Task<ApiResponse<HrmCommandResult>> SaveContractAsync(SaveHrmContractInput input) =>
        SuccessAsync(service.SaveContractAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("contracts/{id:guid}/activate")]
    public Task<ApiResponse<HrmCommandResult>> ActivateContractAsync(Guid id, ChangeHrmContractStatusInput input) =>
        SuccessAsync(service.ActivateContractAsync(GetOrgId(), GetUserId(), id, input));

    [HttpPost("contracts/{id:guid}/terminate")]
    public Task<ApiResponse<HrmCommandResult>> TerminateContractAsync(Guid id, ChangeHrmContractStatusInput input) =>
        SuccessAsync(service.TerminateContractAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
