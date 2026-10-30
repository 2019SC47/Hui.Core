using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.MES.Admin;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class MesAdminApplicationContractsModule : AbpModule
{
}
