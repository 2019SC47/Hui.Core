using Volo.Abp.Modularity;

namespace Hui.Core.Job;

[DependsOn(typeof(JobDomainSharedModule))]
public class JobDomainModule : AbpModule
{
}
