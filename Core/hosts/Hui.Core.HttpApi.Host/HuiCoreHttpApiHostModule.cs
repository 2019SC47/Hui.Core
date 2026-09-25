using Hui.Core.HttpApi.Host.Middleware;
using Hui.Core.Infrastructure;
using Hui.Core.System;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Volo.Abp;
using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Autofac;
using Volo.Abp.Modularity;
using Volo.Abp.Swashbuckle;

namespace Hui.Core.HttpApi.Host;

[DependsOn(
    typeof(AbpAspNetCoreMvcModule),
    typeof(AbpAutofacModule),
    typeof(AbpSwashbuckleModule),
    typeof(HuiCoreInfrastructureModule),
    typeof(HuiCoreSystemHttpApiModule)
)]
public class HuiCoreHttpApiHostModule : AbpModule
{
    private const string CorsPolicyName = "Default";

    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        var configuration = context.Services.GetConfiguration();
        var origins = configuration
            .GetSection("Cors:Origins")
            .GetChildren()
            .Select(x => x.Value)
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Cast<string>()
            .ToArray();

        context.Services.AddAbpSwaggerGen();
        context.Services.AddHealthChecks();
        context.Services.AddCors(options =>
        {
            options.AddPolicy(CorsPolicyName, policy =>
            {
                if (origins.Length > 0)
                {
                    policy.WithOrigins(origins)
                        .AllowAnyHeader()
                        .AllowAnyMethod()
                        .AllowCredentials();
                }
            });
        });
    }

    public override void OnApplicationInitialization(ApplicationInitializationContext context)
    {
        var app = context.GetApplicationBuilder();
        var environment = context.GetEnvironment();

        if (environment.IsDevelopment())
        {
            app.UseDeveloperExceptionPage();
            app.UseSwagger();
            app.UseAbpSwaggerUI();
        }

        app.UseForwardedHeaders(new ForwardedHeadersOptions
        {
            ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
        });
        app.UseMiddleware<GlobalExceptionMiddleware>();
        app.UseMiddleware<TraceIdMiddleware>();
        app.UseRouting();
        app.UseCors(CorsPolicyName);
        app.UseConfiguredEndpoints(options =>
        {
            options.MapHealthChecks("/health/live", new HealthCheckOptions
            {
                Predicate = _ => false
            });
            options.MapHealthChecks("/health/ready", new HealthCheckOptions
            {
                Predicate = registration => registration.Tags.Contains("ready")
            });
        });
    }
}

