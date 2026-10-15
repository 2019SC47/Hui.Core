using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Partner;

[DependsOn(
    typeof(PartnerDomainSharedModule),
    typeof(AbpDddApplicationContractsModule))]
public class PartnerApplicationContractsModule : AbpModule
{
}
