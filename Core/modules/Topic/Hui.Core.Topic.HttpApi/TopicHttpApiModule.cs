using Volo.Abp.Modularity;

namespace Hui.Core.Topic;

[DependsOn(typeof(TopicApplicationModule))]
public class TopicHttpApiModule : AbpModule
{
}
