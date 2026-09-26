using Volo.Abp.Modularity;

namespace Hui.Core.Podcast.Admin;

[DependsOn(typeof(PodcastAdminApplicationModule))]
public class PodcastAdminHttpApiModule : AbpModule
{
}
