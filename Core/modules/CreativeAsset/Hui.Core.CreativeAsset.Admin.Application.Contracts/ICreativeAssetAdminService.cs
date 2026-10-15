using Hui.Core.Paging;
using Volo.Abp.Application.Services;

namespace Hui.Core.CreativeAsset.Admin;

public interface ICreativeAssetAdminService : IApplicationService
{
    Task<PageResult<CreativeAssetAdminListDto>> GetListAsync(CreativeAssetAdminQueryInput input);
    Task<CreativeAssetAdminDetailDto> GetDetailAsync(Guid id);
    Task ChangeStatusAsync(Guid id, Guid currentAdminUserId, ChangeAssetStatusInput input);
    Task<(Stream Stream, string ContentType, string FileName)> DownloadVersionAsync(Guid id, Guid versionId, Guid currentAdminUserId);
}
