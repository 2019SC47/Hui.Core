using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.System.Employees;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/system/employees")]
public class EmployeeController(EmployeeService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<EmployeeDto>>> GetListAsync([FromQuery] EmployeeQuery input) => SuccessAsync(service.GetListAsync(input));

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveEmployeeInput input) => SuccessAsync(service.SaveAsync(input));

    [HttpDelete("{id:guid}")]
    public Task<ApiResponse<object?>> DeleteAsync(Guid id) => SuccessAsync(service.DeleteAsync(id));
}
