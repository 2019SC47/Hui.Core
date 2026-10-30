using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.SRM.Partner;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class SrmApplicationContractsModule : AbpModule
{
}
