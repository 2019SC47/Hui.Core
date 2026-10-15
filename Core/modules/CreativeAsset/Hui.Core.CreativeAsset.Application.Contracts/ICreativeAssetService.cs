using Hui.Core.Paging;
using Volo.Abp.Application.Services;

namespace Hui.Core.CreativeAsset;

public interface ICreativeAssetService : IApplicationService
{
    // 素材 CRUD 与发布
    Task<Guid> CreateAssetAsync(Guid userId, CreateAssetInput input);
    Task UpdateAssetAsync(Guid assetId, Guid userId, UpdateAssetInput input);
    Task<Guid> CreateVersionAsync(Guid assetId, Guid userId, CreateAssetVersionInput input);
    Task PublishAssetAsync(Guid assetId, Guid userId);
    Task<PageResult<AssetListDto>> GetPublicListAsync(AssetQueryInput input);
    Task<PageResult<AssetListDto>> GetMyListAsync(Guid userId, AssetQueryInput input);
    Task<AssetDetailDto> GetDetailAsync(Guid assetId, Guid? currentUserId);
    Task<(Stream Stream, string ContentType, string FileName)> DownloadVersionAsync(Guid assetId, Guid versionId, Guid? currentUserId);

    // 创作项目与素材版本引用
    Task<Guid> CreateProjectAsync(Guid userId, CreateProjectInput input);
    Task<List<ProjectDto>> GetMyProjectsAsync(Guid userId);
    Task<ProjectDto> GetProjectDetailAsync(Guid projectId, Guid userId);
    Task AddProjectItemAsync(Guid projectId, Guid userId, AddProjectItemInput input);
    Task RemoveProjectItemAsync(Guid projectId, Guid projectItemId, Guid userId);
}
