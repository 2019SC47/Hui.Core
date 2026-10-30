using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.QMS.Admin;

[DependsOn(typeof(QmsAdminApplicationContractsModule), typeof(AbpAspNetCoreMvcModule))]
public class QmsAdminHttpApiModule : AbpModule
{
}
