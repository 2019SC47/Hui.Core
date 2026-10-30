using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.MES;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class MesApplicationContractsModule : AbpModule
{
}
