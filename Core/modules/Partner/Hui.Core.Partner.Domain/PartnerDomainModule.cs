using Hui.Core.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.Partner;

[DependsOn(
    typeof(PartnerDomainSharedModule),
    typeof(HuiCoreDomainModule))]
public class PartnerDomainModule : AbpModule
{
}
