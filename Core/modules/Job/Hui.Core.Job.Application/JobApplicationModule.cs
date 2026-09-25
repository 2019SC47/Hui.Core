using Microsoft.Extensions.DependencyInjection;
using Quartz;
using Volo.Abp.Modularity;

namespace Hui.Core.Job;

[DependsOn(typeof(JobDomainModule))]
public class JobApplicationModule : AbpModule
{
    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        context.Services.AddQuartz();
        context.Services.AddQuartzHostedService(options => options.WaitForJobsToComplete = true);
        context.Services.AddHostedService<JobStartupSyncService>();
    }
}
