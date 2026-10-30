using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.EAM.Admin;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class EamAdminApplicationContractsModule : AbpModule
{
}
