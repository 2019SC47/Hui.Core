using Volo.Abp.Modularity;

namespace Hui.Core.School.Admin;

[DependsOn(typeof(SchoolDomainModule), typeof(SchoolAdminApplicationContractsModule))]
public class SchoolAdminApplicationModule : AbpModule
{
}
