using Volo.Abp.Modularity;

namespace Hui.Core.CloudDisk;

[DependsOn(typeof(CloudDiskDomainSharedModule))]
public class CloudDiskDomainModule : AbpModule
{
}
