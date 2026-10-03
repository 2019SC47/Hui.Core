using Volo.Abp.Modularity;

namespace Hui.Core.Topic;

[DependsOn(typeof(TopicDomainSharedModule))]
public class TopicApplicationContractsModule : AbpModule
{
}
