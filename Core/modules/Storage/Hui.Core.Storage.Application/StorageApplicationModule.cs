using Volo.Abp.Modularity;
using Microsoft.Extensions.DependencyInjection;
using Hui.Core.Storage.Files;

namespace Hui.Core.Storage;

[DependsOn(typeof(StorageDomainModule), typeof(StorageApplicationContractsModule))]
public class StorageApplicationModule : AbpModule
{
    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        var configuration = context.Services.GetConfiguration();
        context.Services.AddOptions<StorageFtpOptions>()
            .Bind(configuration.GetSection(StorageFtpOptions.SectionName));
    }
}
