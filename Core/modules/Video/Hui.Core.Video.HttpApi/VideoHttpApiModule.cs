using Volo.Abp.Modularity;

namespace Hui.Core.Video;

[DependsOn(typeof(VideoApplicationModule))]
public class VideoHttpApiModule : AbpModule
{
}
