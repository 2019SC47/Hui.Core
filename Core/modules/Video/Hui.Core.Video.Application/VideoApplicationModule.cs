using Hui.Core.Storage;
using Volo.Abp.Modularity;

namespace Hui.Core.Video;

[DependsOn(typeof(VideoDomainModule), typeof(VideoApplicationContractsModule), typeof(StorageApplicationModule))]
public class VideoApplicationModule : AbpModule
{
}
