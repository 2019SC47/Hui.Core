using Volo.Abp.Modularity;

namespace Hui.Core.Mall.Admin;

[DependsOn(typeof(MallAdminApplicationModule))]
public class MallAdminHttpApiModule : AbpModule
{
}

