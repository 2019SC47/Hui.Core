using Volo.Abp.Modularity;

namespace Hui.Core.Video.Admin;

[DependsOn(typeof(VideoAdminApplicationModule))]
public class VideoAdminHttpApiModule : AbpModule
{
}
