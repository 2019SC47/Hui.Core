using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Users;

namespace Hui.Core.CreativeAsset.Controllers;

[ApiController]
[Route("api/v1/creative-assets")]
public class CreativeAssetController(ICreativeAssetService assetService) : BaseApiController
{
    [HttpGet]
    [AllowAnonymous]
    public Task<ApiResponse<PageResult<AssetListDto>>> GetPublicListAsync([FromQuery] AssetQueryInput input) =>
        SuccessAsync(assetService.GetPublicListAsync(input));

    [HttpGet("mine")]
    [Authorize]
    public Task<ApiResponse<PageResult<AssetListDto>>> GetMyListAsync([FromQuery] AssetQueryInput input) =>
        SuccessAsync(assetService.GetMyListAsync(CurrentUser.GetId(), input));

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public Task<ApiResponse<AssetDetailDto>> GetDetailAsync(Guid id) =>
        SuccessAsync(assetService.GetDetailAsync(id, CurrentUser.Id));

    [HttpPost]
    [Authorize]
    public async Task<ApiResponse<object>> CreateAsync([FromBody] CreateAssetInput input)
    {
        var id = await assetService.CreateAssetAsync(CurrentUser.GetId(), input);
        return Success((object)new { id });
    }

    [HttpPut("{id:guid}")]
    [Authorize]
    public async Task<ApiResponse<object?>> UpdateAsync(Guid id, [FromBody] UpdateAssetInput input)
    {
        await assetService.UpdateAssetAsync(id, CurrentUser.GetId(), input);
        return Success();
    }

    [HttpPost("{id:guid}/versions")]
    [Authorize]
    public async Task<ApiResponse<object>> CreateVersionAsync(Guid id, [FromBody] CreateAssetVersionInput input)
    {
        var versionId = await assetService.CreateVersionAsync(id, CurrentUser.GetId(), input);
        return Success((object)new { versionId });
    }

    [HttpPost("{id:guid}/publish")]
    [Authorize]
    public async Task<ApiResponse<object?>> PublishAsync(Guid id)
    {
        await assetService.PublishAssetAsync(id, CurrentUser.GetId());
        return Success();
    }

    [HttpGet("{id:guid}/versions/{versionId:guid}/download")]
    [AllowAnonymous]
    public async Task<IActionResult> DownloadVersionAsync(Guid id, Guid versionId)
    {
        var (stream, contentType, fileName) = await assetService.DownloadVersionAsync(id, versionId, CurrentUser.Id);
        return File(stream, contentType, fileName, enableRangeProcessing: true);
    }

    [HttpGet("categories")]
    [AllowAnonymous]
    public ApiResponse<string[]> GetCategories() => Success(CreativeAssetCategories.All);

    [HttpGet("licenses")]
    [AllowAnonymous]
    public ApiResponse<string[]> GetLicenses() => Success(CreativeAssetLicenses.All);
}
