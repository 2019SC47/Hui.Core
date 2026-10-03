using Volo.Abp.Modularity;
using Hui.Core.Topic;

namespace Hui.Core.Space.Admin;

[DependsOn(
    typeof(SpaceDomainModule),
    typeof(SpaceAdminApplicationContractsModule),
    typeof(TopicApplicationContractsModule))]
public class SpaceAdminApplicationModule : AbpModule
{
}
