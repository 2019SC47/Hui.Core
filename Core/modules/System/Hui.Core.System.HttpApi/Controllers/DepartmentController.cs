using Hui.Core.HttpApi;
using Hui.Core.System.Departments;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/system/departments")]
public class DepartmentController(DepartmentService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<List<DepartmentDto>>> GetListAsync(Guid? orgId) => SuccessAsync(service.GetListAsync(orgId));

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveDepartmentInput input) => SuccessAsync(service.SaveAsync(input));

    [HttpDelete("{id:guid}")]
    public Task<ApiResponse<object?>> DeleteAsync(Guid id) => SuccessAsync(service.DeleteAsync(id));
}
