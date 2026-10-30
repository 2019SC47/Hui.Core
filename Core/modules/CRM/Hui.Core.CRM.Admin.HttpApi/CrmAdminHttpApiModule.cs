using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.CRM.Admin;

[DependsOn(typeof(AbpAspNetCoreMvcModule), typeof(CrmAdminApplicationModule))]
public class CrmAdminHttpApiModule : AbpModule
{
}
