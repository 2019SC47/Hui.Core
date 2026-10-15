using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Users;

namespace Hui.Core.CreativeAsset.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/creative-assets")]
public class CreativeAssetAdminController(ICreativeAssetAdminService adminService) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<CreativeAssetAdminListDto>>> GetListAsync([FromQuery] CreativeAssetAdminQueryInput input) =>
        SuccessAsync(adminService.GetListAsync(input));

    [HttpGet("{id:guid}")]
    public Task<ApiResponse<CreativeAssetAdminDetailDto>> GetDetailAsync(Guid id) =>
        SuccessAsync(adminService.GetDetailAsync(id));

    [HttpPost("{id:guid}/status")]
    public async Task<ApiResponse<object?>> ChangeStatusAsync(Guid id, [FromBody] ChangeAssetStatusInput input)
    {
        await adminService.ChangeStatusAsync(id, CurrentUser.GetId(), input);
        return Success();
    }

    [HttpGet("{id:guid}/versions/{versionId:guid}/download")]
    public async Task<IActionResult> DownloadVersionAsync(Guid id, Guid versionId)
    {
        var (stream, contentType, fileName) = await adminService.DownloadVersionAsync(id, versionId, CurrentUser.GetId());
        return File(stream, contentType, fileName, enableRangeProcessing: true);
    }
}
