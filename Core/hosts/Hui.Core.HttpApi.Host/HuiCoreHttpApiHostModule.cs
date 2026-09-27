using Hui.Core.HttpApi.Host.Middleware;
using Hui.Core.Infrastructure;
using Hui.Core.Blog;
using Hui.Core.Blog.Admin;
using Hui.Core.Forum;
using Hui.Core.Forum.Admin;
using Hui.Core.Space;
using Hui.Core.Space.Admin;
using Hui.Core.Social;
using Hui.Core.Social.Admin;
using Hui.Core.Chat;
using Hui.Core.Chat.Admin;
using Hui.Core.Job.Admin;
using Hui.Core.Storage.Admin;
using Hui.Core.CloudDisk;
using Hui.Core.Member;
using Hui.Core.Member.Admin;
using Hui.Core.Game;
using Hui.Core.Game.Admin;
using Hui.Core.Video;
using Hui.Core.Video.Admin;
using Hui.Core.Podcast;
using Hui.Core.Mall;
using Hui.Core.Mall.Admin;
using Hui.Core.OA;
using Hui.Core.OA.Admin;
using Hui.Core.School;
using Hui.Core.School.Admin;
using Hui.Core.ERP.Admin;
using Hui.Core.Podcast.Admin;
using Hui.Core.Recommend;
using Hui.Core.Search;
using Hui.Core.Workflow;
using Hui.Core.Workflow.Admin;
using Hui.Core.System;
using Hui.Core.System.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using Volo.Abp;
using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc.AntiForgery;
using Volo.Abp.Autofac;
using Volo.Abp.Modularity;
using Volo.Abp.Swashbuckle;

namespace Hui.Core.HttpApi.Host;

[DependsOn(
    typeof(AbpAspNetCoreMvcModule),
    typeof(AbpAutofacModule),
    typeof(AbpSwashbuckleModule),
    typeof(HuiCoreInfrastructureModule),
    typeof(HuiCoreSystemHttpApiModule),
    typeof(BlogHttpApiModule),
    typeof(BlogAdminHttpApiModule),
    typeof(ForumHttpApiModule),
    typeof(ForumAdminHttpApiModule),
    typeof(SpaceHttpApiModule),
    typeof(SpaceAdminHttpApiModule),
    typeof(SocialHttpApiModule),
    typeof(SocialAdminHttpApiModule),
    typeof(ChatHttpApiModule),
    typeof(ChatAdminHttpApiModule),
    typeof(JobAdminHttpApiModule),
    typeof(StorageAdminHttpApiModule),
    typeof(CloudDiskHttpApiModule),
    typeof(MemberHttpApiModule),
    typeof(MemberAdminHttpApiModule),
    typeof(GameHttpApiModule),
    typeof(GameAdminHttpApiModule),
    typeof(VideoHttpApiModule),
    typeof(VideoAdminHttpApiModule),
    typeof(PodcastHttpApiModule),
    typeof(MallHttpApiModule),
    typeof(MallAdminHttpApiModule),
    typeof(OaHttpApiModule),
    typeof(OaAdminHttpApiModule),
    typeof(SchoolHttpApiModule),
    typeof(SchoolAdminHttpApiModule),
    typeof(ErpAdminHttpApiModule),
    typeof(PodcastAdminHttpApiModule),
    typeof(RecommendHttpApiModule),
    typeof(SearchHttpApiModule),
    typeof(WorkflowHttpApiModule),
    typeof(WorkflowAdminHttpApiModule)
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

        var jwt = configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();

        context.Services.AddAbpSwaggerGen();
        context.Services.AddHealthChecks();
        context.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.MapInboundClaims = false;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = jwt.Issuer,
                    ValidateAudience = true,
                    ValidAudience = jwt.Audience,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.SigningKey)),
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromSeconds(30),
                    NameClaimType = "Account"
                };
                options.Events = new JwtBearerEvents
                {
                    OnMessageReceived = context =>
                    {
                        var accessToken = context.Request.Query["access_token"];
                        if (!string.IsNullOrWhiteSpace(accessToken) &&
                            context.HttpContext.Request.Path.StartsWithSegments("/hubs/chat"))
                        {
                            context.Token = accessToken;
                        }
                        return Task.CompletedTask;
                    }
                };
            });
        context.Services.AddAuthorization();
        Configure<AbpAntiForgeryOptions>(options =>
        {
            options.AutoValidate = false;
        });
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

        var seedAssetsPath = Path.Combine(AppContext.BaseDirectory, "seed-assets");
        if (Directory.Exists(seedAssetsPath))
        {
            var seedAssetsProvider = new PhysicalFileProvider(seedAssetsPath);
            app.UseStaticFiles(new StaticFileOptions
            {
                FileProvider = seedAssetsProvider,
                RequestPath = "/seed-assets"
            });
            app.UseStaticFiles(new StaticFileOptions
            {
                FileProvider = seedAssetsProvider,
                RequestPath = "/api/v1/seed-assets"
            });
        }

        app.UseMiddleware<GlobalExceptionMiddleware>();
        app.UseMiddleware<TraceIdMiddleware>();
        app.UseMiddleware<OperationLogMiddleware>();
        app.UseRouting();
        app.UseMiddleware<AuthRateLimitMiddleware>();
        app.UseCors(CorsPolicyName);
        app.UseAuthentication();
        app.UseMiddleware<BlacklistMiddleware>();
        app.UseMiddleware<InternalPlatformMiddleware>();
        app.UseMiddleware<AdminPermissionMiddleware>();
        app.UseAuthorization();
        app.UseConfiguredEndpoints(options =>
        {
            options.MapHub<ChatHub>("/hubs/chat");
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
