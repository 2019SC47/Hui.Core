using Volo.Abp.Modularity;

namespace Hui.Core.CloudDisk;

[DependsOn(typeof(CloudDiskDomainSharedModule))]
public class CloudDiskApplicationContractsModule : AbpModule
{
}
