using Hui.Core.Domain.Shared;
using Volo.Abp.Modularity;

namespace Hui.Core.Partner;

[DependsOn(typeof(HuiCoreDomainSharedModule))]
public class PartnerDomainSharedModule : AbpModule
{
}
