using Hui.Core.CloudDisk;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Document;

[DependsOn(
    typeof(DocumentDomainModule),
    typeof(DocumentApplicationContractsModule),
    typeof(CloudDiskDomainModule),
    typeof(AbpDddApplicationModule))]
public class DocumentApplicationModule : AbpModule
{
}
