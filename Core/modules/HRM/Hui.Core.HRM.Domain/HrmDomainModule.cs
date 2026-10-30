using Hui.Core.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.HRM;

[DependsOn(typeof(HuiCoreDomainModule))]
public class HrmDomainModule : AbpModule
{
}
