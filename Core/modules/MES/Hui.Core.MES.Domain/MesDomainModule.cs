using Hui.Core.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.MES;

[DependsOn(typeof(HuiCoreDomainModule))]
public class MesDomainModule : AbpModule
{
}
