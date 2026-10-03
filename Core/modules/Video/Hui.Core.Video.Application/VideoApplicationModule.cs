using Hui.Core.Storage;
using Hui.Core.Topic;
using Volo.Abp.Modularity;

namespace Hui.Core.Video;

[DependsOn(
    typeof(VideoDomainModule),
    typeof(VideoApplicationContractsModule),
    typeof(StorageApplicationModule),
    typeof(TopicApplicationContractsModule))]
public class VideoApplicationModule : AbpModule
{
}
