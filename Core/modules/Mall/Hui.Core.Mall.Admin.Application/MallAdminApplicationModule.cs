using Volo.Abp.Modularity;

namespace Hui.Core.Mall.Admin;

[DependsOn(typeof(MallDomainModule), typeof(MallAdminApplicationContractsModule))]
public class MallAdminApplicationModule : AbpModule
{
}

