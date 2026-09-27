using Volo.Abp.Modularity;
using Hui.Core.OA;

namespace Hui.Core.OA.Admin;

[DependsOn(typeof(OaDomainModule), typeof(OaAdminApplicationContractsModule))]
public class OaAdminApplicationModule : AbpModule
{
}

