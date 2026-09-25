using Volo.Abp.Modularity;

namespace Hui.Core.Space.Admin;

[DependsOn(typeof(SpaceApplicationContractsModule))]
public class SpaceAdminApplicationContractsModule : AbpModule
{
}
