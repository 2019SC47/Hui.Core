using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Literature;

[DependsOn(
    typeof(LiteratureDomainSharedModule),
    typeof(AbpDddApplicationContractsModule)
)]
public class LiteratureApplicationContractsModule : AbpModule
{
}
