using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Literature.Admin;

[DependsOn(
    typeof(LiteratureDomainSharedModule),
    typeof(AbpDddApplicationContractsModule)
)]
public class LiteratureAdminApplicationContractsModule : AbpModule
{
}
