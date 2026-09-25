using Volo.Abp.Modularity;

namespace Hui.Core.Job.Admin;

[DependsOn(typeof(JobApplicationModule), typeof(JobAdminApplicationContractsModule))]
public class JobAdminApplicationModule : AbpModule
{
}
