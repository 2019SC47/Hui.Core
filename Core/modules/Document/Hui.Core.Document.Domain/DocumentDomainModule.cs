using Hui.Core.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.Document;

[DependsOn(typeof(HuiCoreDomainModule))]
public class DocumentDomainModule : AbpModule
{
}
