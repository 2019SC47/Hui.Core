using Volo.Abp.Modularity;

namespace Hui.Core.Storage.Admin;

[DependsOn(typeof(StorageAdminApplicationModule))]
public class StorageAdminHttpApiModule : AbpModule
{
}
