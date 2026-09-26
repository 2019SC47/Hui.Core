using Volo.Abp.Modularity;

namespace Hui.Core.Video;

[DependsOn(typeof(VideoDomainSharedModule))]
public class VideoApplicationContractsModule : AbpModule
{
}
