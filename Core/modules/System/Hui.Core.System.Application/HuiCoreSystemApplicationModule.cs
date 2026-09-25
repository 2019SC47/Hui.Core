using Volo.Abp.Application;
using Volo.Abp.DependencyInjection;
using Volo.Abp.Modularity;
using Hui.Core.System.Entities;
using Hui.Core.System.Security;
using Hui.Core.Storage;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

namespace Hui.Core.System;

[DependsOn(
    typeof(AbpDddApplicationModule),
    typeof(HuiCoreSystemApplicationContractsModule),
    typeof(HuiCoreSystemDomainModule),
    typeof(StorageApplicationModule)
)]
public class HuiCoreSystemApplicationModule : AbpModule
{
    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        var configuration = context.Services.GetConfiguration();

        context.Services.AddOptions<JwtOptions>()
            .Bind(configuration.GetSection(JwtOptions.SectionName))
            .Validate(options => !string.IsNullOrWhiteSpace(options.Issuer), "Jwt issuer is required.")
            .Validate(options => !string.IsNullOrWhiteSpace(options.Audience), "Jwt audience is required.")
            .Validate(options => options.SigningKey.Length >= 32, "Jwt signing key must be at least 32 characters.")
            .Validate(options => options.AccessTokenMinutes > 0, "AccessTokenMinutes must be greater than 0.")
            .Validate(options => options.RefreshTokenDays > 0, "RefreshTokenDays must be greater than 0.")
            .ValidateOnStart();

        context.Services.AddScoped<IPasswordHasher<SUser>, PasswordHasher<SUser>>();
        context.Services.AddMemoryCache();
    }
}

