using Hui.Core.System.Departments;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/system/departments")]
public class DepartmentController(DepartmentService service) : AbpControllerBase
{
    [HttpGet]
    public Task<List<DepartmentDto>> GetListAsync(Guid? orgId) => service.GetListAsync(orgId);

    [HttpPost("save")]
    public Task<Guid> SaveAsync(SaveDepartmentInput input) => service.SaveAsync(input);

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id)
    {
        await service.DeleteAsync(id);
        return NoContent();
    }
}
