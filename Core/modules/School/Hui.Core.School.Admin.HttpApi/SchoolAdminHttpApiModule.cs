using Volo.Abp.Modularity;

namespace Hui.Core.School.Admin;

[DependsOn(typeof(SchoolAdminApplicationModule))]
public class SchoolAdminHttpApiModule : AbpModule
{
}
