using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.QMS.Admin;

[DependsOn(typeof(QmsDomainModule), typeof(QmsAdminApplicationContractsModule), typeof(AbpDddApplicationModule))]
public class QmsAdminApplicationModule : AbpModule
{
}
