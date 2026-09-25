using Volo.Abp.Modularity;
using Hui.Core.Storage;

namespace Hui.Core.CloudDisk;

[DependsOn(typeof(CloudDiskDomainModule), typeof(CloudDiskApplicationContractsModule), typeof(StorageApplicationModule))]
public class CloudDiskApplicationModule : AbpModule
{
}
