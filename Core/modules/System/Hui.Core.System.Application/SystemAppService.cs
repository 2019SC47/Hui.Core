using Volo.Abp.Application.Services;

namespace Hui.Core.System;

public class SystemAppService : ApplicationService
{
    public object GetInfo()
    {
        return new
        {
            Name = "Hui.Core",
            Module = "System"
        };
    }
}

