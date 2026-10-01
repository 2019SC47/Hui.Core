using Hui.Core.HttpApi;
using Hui.Core.System.ApiActions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/api-actions")]
public class ApiActionController(ApiActionService service) : BaseApiController
{
    [HttpGet] public Task<ApiResponse<List<ApiActionDto>>> GetListAsync() => SuccessAsync(service.GetListAsync());
    [HttpPost("save")] public Task<ApiResponse<object?>> SaveAsync(SaveApiActionInput input) => SuccessAsync(service.SaveAsync(input));
}

