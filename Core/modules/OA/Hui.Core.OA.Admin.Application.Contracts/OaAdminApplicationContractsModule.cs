using Volo.Abp.Modularity;
using Hui.Core.OA;

namespace Hui.Core.OA.Admin;

[DependsOn(typeof(OaDomainSharedModule))]
public class OaAdminApplicationContractsModule : AbpModule
{
}

