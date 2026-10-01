using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.System.OperationLogs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/operation-logs")]
public class OperationLogController(OperationLogService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<OperationLogDto>>> GetListAsync([FromQuery] OperationLogQuery input) => SuccessAsync(service.GetListAsync(input));
}
