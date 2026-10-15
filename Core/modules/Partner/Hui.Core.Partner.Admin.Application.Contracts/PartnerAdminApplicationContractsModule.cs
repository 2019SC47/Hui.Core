using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Partner.Admin;

[DependsOn(
    typeof(PartnerDomainSharedModule),
    typeof(AbpDddApplicationContractsModule))]
public class PartnerAdminApplicationContractsModule : AbpModule
{
}
