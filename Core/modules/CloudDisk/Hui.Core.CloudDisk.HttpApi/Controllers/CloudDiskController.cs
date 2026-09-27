using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Hui.Core.Paging;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.CloudDisk.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/disk")]
public class CloudDiskController(CloudDiskService service) : AbpControllerBase
{
    [HttpGet("entries")]
    public Task<List<DiskEntryDto>> GetListAsync(Guid? parentId) => service.GetListAsync(GetUserId(), parentId);

    [HttpGet("entries/page")]
    public Task<PageResult<DiskEntryDto>> GetListPageAsync([FromQuery] DiskEntryQuery input) =>
        service.GetListPageAsync(GetUserId(), input);

    [HttpPost("folders")]
    public Task<Guid> CreateFolderAsync(CreateDiskFolderInput input) => service.CreateFolderAsync(input, GetUserId());

    [HttpPost("files")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(209_715_200)]
    [RequestFormLimits(MultipartBodyLengthLimit = 220_200_960)]
    public async Task<DiskEntryDto> UploadFileAsync(
        IFormFile file,
        [FromForm] Guid? parentId,
        CancellationToken cancellationToken)
    {
        await using var stream = file.OpenReadStream();
        return await service.UploadFileAsync(
            parentId,
            file.FileName,
            file.ContentType,
            file.Length,
            stream,
            GetUserId(),
            cancellationToken);
    }

    [HttpGet("files/{id:guid}/content")]
    public async Task<IActionResult> DownloadFileAsync(Guid id)
    {
        var file = await service.OpenReadAsync(id, GetUserId());
        return File(file.Stream, file.ContentType, file.FileName, enableRangeProcessing: true);
    }

    [HttpPut("entries/{id:guid}/rename")]
    public async Task<IActionResult> RenameAsync(Guid id, RenameDiskEntryInput input)
    {
        await service.RenameAsync(id, input, GetUserId());
        return NoContent();
    }

    [HttpPut("entries/{id:guid}/move")]
    public async Task<IActionResult> MoveAsync(Guid id, MoveDiskEntryInput input)
    {
        await service.MoveAsync(id, input, GetUserId());
        return NoContent();
    }

    [HttpDelete("entries/{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id)
    {
        await service.DeleteAsync(id, GetUserId());
        return NoContent();
    }

    [HttpGet("recycle-bin")]
    public Task<List<DiskEntryDto>> GetRecycleBinAsync() => service.GetRecycleBinAsync(GetUserId());

    [HttpPost("recycle-bin/{id:guid}/restore")]
    public async Task<IActionResult> RestoreAsync(Guid id)
    {
        await service.RestoreAsync(id, GetUserId());
        return NoContent();
    }

    [HttpDelete("recycle-bin/{id:guid}")]
    public async Task<IActionResult> PermanentlyDeleteAsync(Guid id)
    {
        await service.PermanentlyDeleteAsync(id, GetUserId());
        return NoContent();
    }

    [HttpDelete("recycle-bin")]
    public async Task<IActionResult> EmptyRecycleBinAsync()
    {
        await service.EmptyRecycleBinAsync(GetUserId());
        return NoContent();
    }

    [HttpPost("shares")]
    public Task<DiskShareDto> CreateShareAsync(CreateDiskShareInput input) => service.CreateShareAsync(input, GetUserId());

    [HttpGet("shares")]
    public Task<List<DiskShareDto>> GetSharesAsync() => service.GetSharesAsync(GetUserId());

    [HttpDelete("shares/{id:guid}")]
    public async Task<IActionResult> RevokeShareAsync(Guid id)
    {
        await service.RevokeShareAsync(id, GetUserId());
        return NoContent();
    }

    [HttpGet("usage")]
    public Task<DiskUsageDto> GetUsageAsync() => service.GetUsageAsync(GetUserId());

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) ? id : throw new UnauthorizedAccessException();
    }
}

[ApiController]
[AllowAnonymous]
[Route("api/v1/disk/public")]
public class PublicCloudDiskController(CloudDiskService service) : AbpControllerBase
{
    [HttpGet("{token}")]
    public Task<PublicDiskShareDto> GetShareAsync(string token, Guid? parentId) =>
        service.GetPublicShareAsync(token, parentId);

    [HttpGet("{token}/files/{id:guid}/content")]
    public async Task<IActionResult> DownloadAsync(string token, Guid id)
    {
        var file = await service.OpenSharedReadAsync(token, id);
        return File(file.Stream, file.ContentType, file.FileName, enableRangeProcessing: true);
    }
}
