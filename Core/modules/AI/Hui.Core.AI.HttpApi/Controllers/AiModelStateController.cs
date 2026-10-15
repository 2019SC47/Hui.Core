using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.AI.Controllers;

[Authorize, ApiController, Route("api/v2/ai/models/state")]
public sealed class AiModelStateController(IAiPersonaChatService service) : BaseApiController
{
    [HttpGet]
    public async Task<ApiResponse<IReadOnlyList<AiModelStateDto>>> GetAsync(CancellationToken cancellationToken) =>
        Success(await service.GetModelStatesAsync(cancellationToken));
}
