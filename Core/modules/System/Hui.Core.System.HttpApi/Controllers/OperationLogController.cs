using Hui.Core.Paging;
using Hui.Core.System.OperationLogs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/operation-logs")]
public class OperationLogController(OperationLogService service) : AbpControllerBase
{
    [HttpGet]
    public Task<PageResult<OperationLogDto>> GetListAsync([FromQuery] OperationLogQuery input) => service.GetListAsync(input);
}
