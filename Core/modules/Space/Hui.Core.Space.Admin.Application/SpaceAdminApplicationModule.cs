using Volo.Abp.Modularity;

namespace Hui.Core.Space.Admin;

[DependsOn(typeof(SpaceDomainModule), typeof(SpaceAdminApplicationContractsModule))]
public class SpaceAdminApplicationModule : AbpModule
{
}
