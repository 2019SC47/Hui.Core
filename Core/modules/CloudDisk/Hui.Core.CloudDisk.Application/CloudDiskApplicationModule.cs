using Volo.Abp.Modularity;

namespace Hui.Core.CloudDisk;

[DependsOn(typeof(CloudDiskDomainModule), typeof(CloudDiskApplicationContractsModule))]
public class CloudDiskApplicationModule : AbpModule
{
}
