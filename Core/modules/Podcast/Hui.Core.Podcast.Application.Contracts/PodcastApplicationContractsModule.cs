using Volo.Abp.Modularity;

namespace Hui.Core.Podcast;

[DependsOn(typeof(PodcastDomainSharedModule))]
public class PodcastApplicationContractsModule : AbpModule
{
}
