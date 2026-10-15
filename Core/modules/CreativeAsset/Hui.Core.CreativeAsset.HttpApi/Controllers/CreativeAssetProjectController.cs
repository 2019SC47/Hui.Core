using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Users;

namespace Hui.Core.CreativeAsset.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/creative-asset-projects")]
public class CreativeAssetProjectController(ICreativeAssetService assetService) : BaseApiController
{
    [HttpGet("mine")]
    public Task<ApiResponse<List<ProjectDto>>> GetMyProjectsAsync() =>
        SuccessAsync(assetService.GetMyProjectsAsync(CurrentUser.GetId()));

    [HttpGet("{id:guid}")]
    public Task<ApiResponse<ProjectDto>> GetDetailAsync(Guid id) =>
        SuccessAsync(assetService.GetProjectDetailAsync(id, CurrentUser.GetId()));

    [HttpPost]
    public async Task<ApiResponse<object>> CreateAsync([FromBody] CreateProjectInput input)
    {
        var id = await assetService.CreateProjectAsync(CurrentUser.GetId(), input);
        return Success((object)new { id });
    }

    [HttpPost("{id:guid}/items")]
    public async Task<ApiResponse<object?>> AddItemAsync(Guid id, [FromBody] AddProjectItemInput input)
    {
        await assetService.AddProjectItemAsync(id, CurrentUser.GetId(), input);
        return Success();
    }

    [HttpDelete("{id:guid}/items/{itemId:guid}")]
    public async Task<ApiResponse<object?>> RemoveItemAsync(Guid id, Guid itemId)
    {
        await assetService.RemoveProjectItemAsync(id, itemId, CurrentUser.GetId());
        return Success();
    }
}
