using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.HRM;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class HrmApplicationContractsModule : AbpModule
{
}
