using Volo.Abp.Modularity;
using Hui.Core.Storage;
using Hui.Core.Member;
using Microsoft.Extensions.DependencyInjection;

namespace Hui.Core.CloudDisk;

[DependsOn(typeof(CloudDiskDomainModule), typeof(CloudDiskApplicationContractsModule), typeof(StorageApplicationModule), typeof(MemberDomainModule))]
public class CloudDiskApplicationModule : AbpModule
{
    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        var configuration = context.Services.GetConfiguration();
        context.Services.AddOptions<CloudDiskOptions>()
            .Bind(configuration.GetSection(CloudDiskOptions.SectionName));
    }
}
