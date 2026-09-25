using Volo.Abp.Modularity;

namespace Hui.Core.Job.Admin;

[DependsOn(typeof(JobDomainSharedModule))]
public class JobAdminApplicationContractsModule : AbpModule
{
}
