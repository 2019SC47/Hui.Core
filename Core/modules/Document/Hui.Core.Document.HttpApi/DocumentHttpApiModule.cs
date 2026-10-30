using Hui.Core.CloudDisk;
using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.Document;

[DependsOn(typeof(AbpAspNetCoreMvcModule), typeof(DocumentApplicationModule), typeof(CloudDiskApplicationModule))]
public class DocumentHttpApiModule : AbpModule
{
}
