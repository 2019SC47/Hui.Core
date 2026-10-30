using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.SRM.Admin;

[DependsOn(typeof(SrmAdminApplicationContractsModule), typeof(AbpAspNetCoreMvcModule))]
public class SrmAdminHttpApiModule : AbpModule
{
}
