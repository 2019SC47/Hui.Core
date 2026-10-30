using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.CRM.Admin;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class CrmAdminApplicationContractsModule : AbpModule
{
}
