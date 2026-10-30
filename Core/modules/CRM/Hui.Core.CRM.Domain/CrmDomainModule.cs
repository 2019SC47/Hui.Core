using Hui.Core.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.CRM;

[DependsOn(typeof(HuiCoreDomainModule))]
public class CrmDomainModule : AbpModule
{
}
