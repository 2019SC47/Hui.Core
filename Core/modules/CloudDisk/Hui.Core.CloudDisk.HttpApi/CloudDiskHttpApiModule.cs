using Volo.Abp.Modularity;

namespace Hui.Core.CloudDisk;

[DependsOn(typeof(CloudDiskApplicationModule))]
public class CloudDiskHttpApiModule : AbpModule
{
}
