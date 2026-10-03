using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Hui.Core.HttpApi;
using Hui.Core.Paging;

namespace Hui.Core.CloudDisk.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/disk")]
public class CloudDiskController(CloudDiskService service) : BaseApiController
{
    [HttpGet("entries")]
    public Task<ApiResponse<List<DiskEntryDto>>> GetListAsync(Guid? parentId) => SuccessAsync(service.GetListAsync(GetUserId(), parentId));

    [HttpGet("entries/page")]
    public Task<ApiResponse<PageResult<DiskEntryDto>>> GetListPageAsync([FromQuery] DiskEntryQuery input) =>
        SuccessAsync(service.GetListPageAsync(GetUserId(), input));

    [HttpPost("folders")]
    public Task<ApiResponse<Guid>> CreateFolderAsync(CreateDiskFolderInput input) => SuccessAsync(service.CreateFolderAsync(input, GetUserId()));

    [HttpPost("files")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(209_715_200)]
    [RequestFormLimits(MultipartBodyLengthLimit = 220_200_960)]
    public async Task<ApiResponse<DiskEntryDto>> UploadFileAsync(
        IFormFile file,
        [FromForm] Guid? parentId,
        CancellationToken cancellationToken)
    {
        await using var stream = file.OpenReadStream();
        return Success(await service.UploadFileAsync(
            parentId,
            file.FileName,
            file.ContentType,
            file.Length,
            stream,
            GetUserId(),
            cancellationToken));
    }

    [HttpGet("files/{id:guid}/content")]
    public async Task<IActionResult> DownloadFileAsync(Guid id)
    {
        var file = await service.OpenReadAsync(id, GetUserId());
        return File(file.Stream, file.ContentType, file.FileName, enableRangeProcessing: true);
    }

    [HttpPut("entries/{id:guid}/rename")]
    public Task<ApiResponse<object?>> RenameAsync(Guid id, RenameDiskEntryInput input) => SuccessAsync(service.RenameAsync(id, input, GetUserId()));

    [HttpPut("entries/{id:guid}/move")]
    public Task<ApiResponse<object?>> MoveAsync(Guid id, MoveDiskEntryInput input) => SuccessAsync(service.MoveAsync(id, input, GetUserId()));

    [HttpDelete("entries/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteAsync(Guid id) => SuccessAsync(service.DeleteAsync(id, GetUserId()));

    [HttpGet("recycle-bin")]
    public Task<ApiResponse<List<DiskEntryDto>>> GetRecycleBinAsync() => SuccessAsync(service.GetRecycleBinAsync(GetUserId()));

    [HttpGet("recycle-bin/page")]
    public Task<ApiResponse<PageResult<DiskEntryDto>>> GetRecycleBinPageAsync([FromQuery] DiskRecycleQuery input) =>
        SuccessAsync(service.GetRecycleBinPageAsync(GetUserId(), input));

    [HttpPost("recycle-bin/{id:guid}/restore")]
    public Task<ApiResponse<object?>> RestoreAsync(Guid id) => SuccessAsync(service.RestoreAsync(id, GetUserId()));

    [HttpDelete("recycle-bin/{id:guid}")]
    public Task<ApiResponse<object?>> PermanentlyDeleteAsync(Guid id) => SuccessAsync(service.PermanentlyDeleteAsync(id, GetUserId()));

    [HttpDelete("recycle-bin")]
    public Task<ApiResponse<object?>> EmptyRecycleBinAsync() => SuccessAsync(service.EmptyRecycleBinAsync(GetUserId()));

    [HttpPost("shares")]
    public Task<ApiResponse<DiskShareDto>> CreateShareAsync(CreateDiskShareInput input) => SuccessAsync(service.CreateShareAsync(input, GetUserId()));

    [HttpGet("shares")]
    public Task<ApiResponse<List<DiskShareDto>>> GetSharesAsync() => SuccessAsync(service.GetSharesAsync(GetUserId()));

    [HttpGet("shares/page")]
    public Task<ApiResponse<PageResult<DiskShareDto>>> GetSharesPageAsync([FromQuery] DiskShareQuery input) =>
        SuccessAsync(service.GetSharesPageAsync(GetUserId(), input));

    [HttpDelete("shares/{id:guid}")]
    public Task<ApiResponse<object?>> RevokeShareAsync(Guid id) => SuccessAsync(service.RevokeShareAsync(id, GetUserId()));

    [HttpGet("usage")]
    public Task<ApiResponse<DiskUsageDto>> GetUsageAsync() => SuccessAsync(service.GetUsageAsync(GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) ? id : throw new UnauthorizedAccessException();
    }
}

[ApiController]
[AllowAnonymous]
[Route("api/v1/disk/public")]
public class PublicCloudDiskController(CloudDiskService service) : BaseApiController
{
    [HttpGet("{token}")]
    public Task<ApiResponse<PublicDiskShareDto>> GetShareAsync(string token, Guid? parentId) =>
        SuccessAsync(service.GetPublicShareAsync(token, parentId));

    [HttpGet("{token}/files/{id:guid}/content")]
    public async Task<IActionResult> DownloadAsync(string token, Guid id)
    {
        var file = await service.OpenSharedReadAsync(token, id);
        return File(file.Stream, file.ContentType, file.FileName, enableRangeProcessing: true);
    }
}
