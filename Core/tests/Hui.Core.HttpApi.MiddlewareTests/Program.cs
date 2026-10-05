global using Microsoft.AspNetCore.Http;
using System.Security.Claims;
using System.Text.Json;
using Hui.Core.HttpApi;
using Hui.Core.HttpApi.Host.Middleware;
using Microsoft.Extensions.DependencyInjection;

using var services = new ServiceCollection().AddOptions().BuildServiceProvider();
var checks = 0;
async Task CheckAsync(string path, ClaimsPrincipal user, int status, int? code, bool nextExpected)
{
    var nextCalled = false;
    var middleware = new InternalPlatformMiddleware(context => { nextCalled = true; return Task.CompletedTask; });
    var context = new DefaultHttpContext { User = user, RequestServices = services };
    context.Request.Path = path;
    context.Response.Body = new MemoryStream();
    await middleware.InvokeAsync(context);
    if (context.Response.StatusCode != status || nextCalled != nextExpected) throw new InvalidOperationException(path);
    if (code.HasValue)
    {
        context.Response.Body.Position = 0;
        using var body = await JsonDocument.ParseAsync(context.Response.Body);
        if (body.RootElement.GetProperty("code").GetInt32() != code || body.RootElement.GetProperty("success").GetBoolean())
            throw new InvalidOperationException("error envelope");
    }
    if (status == 401 && context.Response.Headers.WWWAuthenticate != "Bearer") throw new InvalidOperationException("challenge header");
    checks++;
    Console.WriteLine($"PASS {path}: {status}");
}
var anonymous = new ClaimsPrincipal(new ClaimsIdentity());
ClaimsPrincipal Authenticated(string? platform) => new(new ClaimsIdentity(
    platform == null ? [] : [new Claim("Platform", platform)], "test"));
await CheckAsync("/api/v1/admin/system/users", anonymous, 401, ApiResponseCodes.Unauthorized, false);
await CheckAsync("/api/v2/admin/erp/test", anonymous, 401, ApiResponseCodes.Unauthorized, false);
await CheckAsync("/api/v1/system/orgs/mine", anonymous, 401, ApiResponseCodes.Unauthorized, false);
await CheckAsync("/hubs/dashboard", anonymous, 401, ApiResponseCodes.Unauthorized, false);
await CheckAsync("/api/v1/admin/system/users", Authenticated("web"), 403, ApiResponseCodes.Forbidden, false);
await CheckAsync("/api/v1/admin/system/users", Authenticated(null), 403, ApiResponseCodes.Forbidden, false);
await CheckAsync("/api/v1/admin/system/users", Authenticated("internal"), 200, null, true);
await CheckAsync("/api/v1/admin/system/users", Authenticated("INTERNAL"), 200, null, true);
await CheckAsync("/api/v1/auth/refresh", anonymous, 200, null, true);
await CheckAsync("/api/v1/blog/posts", anonymous, 200, null, true);
Console.WriteLine($"{checks} middleware checks passed (authenticated principal supplied by fixture, not a JWT pipeline test).");
