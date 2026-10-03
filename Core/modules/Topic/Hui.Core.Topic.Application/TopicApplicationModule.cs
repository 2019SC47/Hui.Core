using Volo.Abp.Modularity;

namespace Hui.Core.Topic;

[DependsOn(typeof(TopicDomainModule), typeof(TopicApplicationContractsModule))]
public class TopicApplicationModule : AbpModule
{
}
