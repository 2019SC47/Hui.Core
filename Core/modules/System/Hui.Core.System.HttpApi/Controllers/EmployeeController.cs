using Hui.Core.Paging;
using Hui.Core.System.Employees;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/system/employees")]
public class EmployeeController(EmployeeService service) : AbpControllerBase
{
    [HttpGet]
    public Task<PageResult<EmployeeDto>> GetListAsync([FromQuery] EmployeeQuery input) => service.GetListAsync(input);

    [HttpPost("save")]
    public Task<Guid> SaveAsync(SaveEmployeeInput input) => service.SaveAsync(input);

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id)
    {
        await service.DeleteAsync(id);
        return NoContent();
    }
}
