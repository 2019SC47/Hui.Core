using Volo.Abp.Modularity;

namespace Hui.Core.Storage;

[DependsOn(typeof(StorageDomainSharedModule))]
public class StorageDomainModule : AbpModule
{
}
