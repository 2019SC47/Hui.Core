using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Document;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class DocumentApplicationContractsModule : AbpModule
{
}
