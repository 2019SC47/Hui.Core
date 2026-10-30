using Hui.Core.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.TMS;

[DependsOn(typeof(HuiCoreDomainModule))]
public class TmsDomainModule : AbpModule
{
}
