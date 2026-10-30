using Hui.Core.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.EAM;

[DependsOn(typeof(HuiCoreDomainModule))]
public class EamDomainModule : AbpModule
{
}
