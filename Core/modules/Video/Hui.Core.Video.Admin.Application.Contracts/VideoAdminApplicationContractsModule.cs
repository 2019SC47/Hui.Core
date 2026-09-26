using Volo.Abp.Modularity;

namespace Hui.Core.Video.Admin;

[DependsOn(typeof(VideoDomainSharedModule))]
public class VideoAdminApplicationContractsModule : AbpModule
{
}
