using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.SRM.Partner;

[DependsOn(typeof(SrmApplicationContractsModule), typeof(AbpAspNetCoreMvcModule))]
public class SrmHttpApiModule : AbpModule
{
}
