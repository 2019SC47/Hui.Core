using Volo.Abp.Modularity;

namespace Hui.Core.Podcast.Admin;

[DependsOn(typeof(PodcastDomainSharedModule))]
public class PodcastAdminApplicationContractsModule : AbpModule
{
}
