using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.QMS.Admin;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class QmsAdminApplicationContractsModule : AbpModule
{
}
