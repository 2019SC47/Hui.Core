using Volo.Abp.Modularity;

namespace Hui.Core.Podcast;

[DependsOn(typeof(PodcastApplicationModule))]
public class PodcastHttpApiModule : AbpModule
{
}
