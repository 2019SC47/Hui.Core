using Volo.Abp.Modularity;

namespace Hui.Core.Job.Admin;

[DependsOn(typeof(JobAdminApplicationModule))]
public class JobAdminHttpApiModule : AbpModule
{
}
