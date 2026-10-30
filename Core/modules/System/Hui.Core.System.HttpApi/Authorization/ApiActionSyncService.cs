using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using Hui.Core.System.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc.ActionConstraints;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Mvc.Infrastructure;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.DependencyInjection;
using SqlSugar;

namespace Hui.Core.System.Authorization;

public sealed class ApiActionSyncService(
    IActionDescriptorCollectionProvider actions,
    IServiceScopeFactory scopeFactory,
    ILogger<ApiActionSyncService> logger) : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        try
        {
            await SyncAsync();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "API action sync failed.");
        }
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    private async Task SyncAsync()
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ISqlSugarClient>();

        var current = await db.Queryable<SApiAction>().ToListAsync();
        var currentMap = current.ToDictionary(
            x => BuildKey(x.HttpMethod, x.Url),
            StringComparer.OrdinalIgnoreCase);

        var now = DateTime.UtcNow;
        var inserts = new List<SApiAction>();
        var updates = new List<SApiAction>();

        foreach (var item in GetActions())
        {
            var key = BuildKey(item.HttpMethod, item.Url);
            if (!currentMap.TryGetValue(key, out var exists))
            {
                item.Id = IdGenerator.New();
                item.CreatedAt = now;
                inserts.Add(item);
                continue;
            }

            var shouldFillPermission = string.IsNullOrWhiteSpace(exists.PermissionCode) &&
                                       !string.IsNullOrWhiteSpace(item.PermissionCode);
            if (exists.Controller == item.Controller &&
                exists.Action == item.Action &&
                exists.AuthType == item.AuthType &&
                exists.RoleCode == item.RoleCode &&
                !shouldFillPermission)
            {
                continue;
            }

            exists.Name = item.Name;
            exists.Controller = item.Controller;
            exists.Action = item.Action;
            exists.AuthType = item.AuthType;
            exists.RoleCode = item.RoleCode;
            if (shouldFillPermission)
            {
                exists.PermissionCode = item.PermissionCode;
            }
            exists.UpdatedAt = now;
            updates.Add(exists);
        }

        if (inserts.Count > 0)
        {
            await db.Insertable(inserts).ExecuteCommandAsync();
        }

        if (updates.Count > 0)
        {
            await db.Updateable(updates).ExecuteCommandAsync();
        }

        logger.LogInformation("API action sync completed. Added {Added}, updated {Updated}.", inserts.Count, updates.Count);
    }

    private List<SApiAction> GetActions()
    {
        var result = new List<SApiAction>();

        foreach (var descriptor in actions.ActionDescriptors.Items.OfType<ControllerActionDescriptor>())
        {
            var route = descriptor.AttributeRouteInfo?.Template;
            if (string.IsNullOrWhiteSpace(route))
            {
                continue;
            }

            if (!route.StartsWith('/'))
            {
                route = "/" + route;
            }

            var methods = descriptor.ActionConstraints?
                .OfType<HttpMethodActionConstraint>()
                .SelectMany(x => x.HttpMethods)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToArray();

            if (methods == null || methods.Length == 0)
            {
                methods = ["GET"];
            }

            var metadata = descriptor.EndpointMetadata;
            var role = metadata.OfType<RoleAuthorizeAttribute>().LastOrDefault();
            var authType = metadata.OfType<AllowAnonymousAttribute>().Any()
                ? ApiAuthTypes.Anonymous
                : role != null
                    ? ApiAuthTypes.Role
                    : metadata.OfType<PermissionAuthorizeAttribute>().Any()
                        ? ApiAuthTypes.Permission
                        : metadata.OfType<AuthorizeAttribute>().Any()
                            ? ApiAuthTypes.Authenticated
                            : ApiAuthTypes.Anonymous;

            foreach (var method in methods)
            {
                result.Add(new SApiAction
                {
                    Name = descriptor.ActionName,
                    Controller = descriptor.ControllerName,
                    Action = descriptor.ActionName,
                    HttpMethod = method.ToUpperInvariant(),
                    Url = route,
                    AuthType = authType,
                    RoleCode = role?.RoleCode,
                    PermissionCode = ResolveDefaultPermissionCode(method, route),
                    Enabled = true
                });
            }
        }

        return result
            .GroupBy(x => BuildKey(x.HttpMethod, x.Url), StringComparer.OrdinalIgnoreCase)
            .Select(x => x.First())
            .ToList();
    }

    private static string? ResolveDefaultPermissionCode(string method, string route)
    {
        var path = route.ToLowerInvariant();
        var httpMethod = method.ToUpperInvariant();
        if (path.StartsWith("/api/v2/erp/dashboard/executive")) return "erp.dashboard.view";
        if (path.StartsWith("/api/v2/erp/dashboard/supply-chain")) return "erp.dashboard.supply-chain.view";
        if (path.StartsWith("/api/v2/mes/dashboard/production")) return "mes.dashboard.view";
        if (path.StartsWith("/api/v2/admin/polls")) return "content.poll";
        if (path.StartsWith("/api/v2/admin/circles")) return "content.circle";
        if (path.StartsWith("/api/v2/admin/topics")) return "content.topic";
        if (path.StartsWith("/api/v1/admin/partner")) return "partner.manage";
        if (path.StartsWith("/api/v1/admin/crm/")) return "crm.manage";
        if (path.StartsWith("/api/v1/admin/qms/inspection-items") ||
            path.StartsWith("/api/v1/admin/qms/inspection-plans")) return "qms.inspection.manage";
        if (path.StartsWith("/api/v1/admin/blog/tags")) return "content.blog-tag";
        if (path.StartsWith("/api/v1/admin/blog")) return "content.blog";
        if (path.StartsWith("/api/v1/admin/forum/boards") ||
            path.StartsWith("/api/v1/admin/forum/board-managers")) return "content.forum-board";
        if (path.StartsWith("/api/v1/admin/forum")) return "content.forum";
        if (path.StartsWith("/api/v1/admin/space")) return "content.space";
        if (path.StartsWith("/api/v1/admin/social")) return "content.social";
        if (path.StartsWith("/api/v1/admin/chat")) return "content.chat";
        if (path.StartsWith("/api/v1/admin/video/categories")) return "video.category";
        if (path.StartsWith("/api/v1/admin/video/comments") ||
            path.StartsWith("/api/v1/admin/video/danmaku")) return "video.comment";
        if (path.StartsWith("/api/v1/admin/video/videos")) return "video.list";
        if (path.StartsWith("/api/v1/admin/podcast/categories")) return "podcast.category";
        if (path.StartsWith("/api/v1/admin/podcast/podcasts")) return "podcast.list";
        if (path.StartsWith("/api/v1/admin/games"))
            return httpMethod == "POST" && path.EndsWith("/sync-steam") ? "content.game.sync" : "content.game";
        if (path.StartsWith("/api/v1/admin/mall")) return "mall.manage";
        if (path.StartsWith("/api/v1/admin/erp/documents")) return "erp.relation.query";

        if (path.StartsWith("/api/v1/admin/erp/budgets"))
            return httpMethod == "POST" && path.EndsWith("/publish") ? "erp.budget.publish" : "erp.budget";
        if (path.StartsWith("/api/v1/admin/erp/budget-lines"))
            return httpMethod == "POST" && path.EndsWith("/reserve") ? "erp.budget.execute" : "erp.budget";
        if (path.StartsWith("/api/v1/admin/erp/budget-commitments"))
            return httpMethod == "POST" && (path.EndsWith("/execute") || path.EndsWith("/release")) ? "erp.budget.execute" : "erp.budget";

        if (path.StartsWith("/api/v1/admin/erp/projects")) return "erp.master.project";
        if (path.StartsWith("/api/v1/admin/erp/suppliers")) return "erp.master.supplier";
        if (path.StartsWith("/api/v1/admin/erp/customers")) return "erp.master.customer";
        if (path.StartsWith("/api/v1/admin/erp/uoms")) return "erp.master.uom";
        if (path.StartsWith("/api/v1/admin/erp/currencies")) return "erp.master.currency";
        if (path.StartsWith("/api/v1/admin/erp/material-categories")) return "erp.master.material-category";
        if (path.StartsWith("/api/v1/admin/erp/materials")) return "erp.master.material";
        if (path.StartsWith("/api/v1/admin/erp/warehouses")) return "erp.master.warehouse";
        if (path.StartsWith("/api/v1/admin/erp/inquiries/") && path.EndsWith("/quotations")) return "erp.purchase.quotation";
        if (path.StartsWith("/api/v1/admin/erp/purchase-requests")) return "erp.purchase.request";
        if (path.StartsWith("/api/v1/admin/erp/inquiries")) return "erp.purchase.inquiry";
        if (path.StartsWith("/api/v1/admin/erp/quotations")) return "erp.purchase.quotation";
        if (path.StartsWith("/api/v1/admin/erp/purchase-orders")) return "erp.purchase.order";
        if (path.StartsWith("/api/v1/admin/erp/goods-receipts"))
            return httpMethod == "POST" && path.EndsWith("/confirm") ? "erp.stock.goods-receipt.confirm" : "erp.stock.goods-receipt";
        if (path.StartsWith("/api/v1/admin/erp/stock-receipts"))
            return httpMethod == "POST" && path.EndsWith("/post") ? "erp.stock.receipt.post" : "erp.stock.receipt";
        if (path.StartsWith("/api/v1/admin/erp/inventory/flows")) return "erp.stock.flow";
        if (path.StartsWith("/api/v1/admin/erp/inventory")) return "erp.stock.inventory";
        if (path.StartsWith("/api/v1/admin/erp/stock-transfers"))
            return httpMethod == "POST" && path.EndsWith("/post") ? "erp.stock.transfer.post" : "erp.stock.transfer";
        if (path.StartsWith("/api/v1/admin/erp/sales-orders")) return "erp.sales.order";
        if (path.StartsWith("/api/v1/admin/erp/deliveries"))
            return httpMethod == "POST" && path.EndsWith("/post") ? "erp.sales.delivery.post" : "erp.sales.delivery";
        if (path.StartsWith("/api/v1/admin/oa/meetings"))
            return httpMethod == "POST" && path.EndsWith("/cancel") ? "oa.meeting.cancel" : "oa.manage";
        if (path.StartsWith("/api/v1/admin/oa/official-documents"))
        {
            if (httpMethod == "POST" && path.EndsWith("/issue")) return "oa.official-document.issue";
            if (httpMethod == "POST" && path.EndsWith("/archive")) return "oa.official-document.archive";
            return "oa.official-document";
        }
        if (path.StartsWith("/api/v1/admin/oa/seal-requests"))
            return httpMethod == "POST" && path.EndsWith("/execute") ? "oa.seal.execute" : "oa.seal.manage";
        if (path.StartsWith("/api/v1/admin/oa/seals")) return "oa.seal.manage";
        if (path.StartsWith("/api/v1/admin/oa/supplies"))
            return httpMethod == "POST" && path.EndsWith("/receive") ? "oa.supply.stock-in" : "oa.supply.manage";
        if (path.StartsWith("/api/v1/admin/oa/supply-requests"))
            return httpMethod == "POST" && path.EndsWith("/issue") ? "oa.supply.issue" : "oa.supply.manage";
        if (path.StartsWith("/api/v1/admin/oa/supply-flows")) return "oa.supply.manage";
        if (path.StartsWith("/api/v1/admin/oa/certificates")) return "oa.certificate.manage";
        if (path.StartsWith("/api/v1/admin/oa/assets")) return "oa.asset.manage";
        if (path.StartsWith("/api/v1/admin/oa/vehicle-dispatches")) return "oa.vehicle.dispatch";
        if (path.StartsWith("/api/v1/admin/oa/vehicle-requests"))
            return httpMethod == "POST" && path.EndsWith("/dispatch") ? "oa.vehicle.dispatch" : "oa.vehicle.manage";
        if (path.StartsWith("/api/v1/admin/oa/vehicles")) return "oa.vehicle.manage";
        if (path.StartsWith("/api/v1/admin/oa/visitors")) return "oa.visitor.manage";
        if (path.StartsWith("/api/v1/admin/oa")) return "oa.manage";
        if (path.StartsWith("/api/v1/admin/school/dashboard")) return "school.home";
        if (path.StartsWith("/api/v1/admin/school/org/schools")) return "school.org.school";
        if (path.StartsWith("/api/v1/admin/school/org/campuses")) return "school.org.campus";
        if (path.StartsWith("/api/v1/admin/school/org/departments")) return "school.org.department";
        if (path.StartsWith("/api/v1/admin/school/academic/majors")) return "school.academic.major";
        if (path.StartsWith("/api/v1/admin/school/academic/grades")) return "school.academic.grade";
        if (path.StartsWith("/api/v1/admin/school/academic/classes")) return "school.academic.class";
        if (path.StartsWith("/api/v1/admin/school/academic/terms/") && httpMethod == "POST" && path.EndsWith("/current"))
            return "school.academic.term.set-current";
        if (path.StartsWith("/api/v1/admin/school/academic/terms")) return "school.academic.term";
        if (path.StartsWith("/api/v1/admin/school/academic/courses")) return "school.academic.course";
        if (path.StartsWith("/api/v1/admin/school/academic/classrooms")) return "school.academic.classroom";
        if (path.StartsWith("/api/v1/admin/school/people/teachers")) return "school.people.teacher";
        if (path.StartsWith("/api/v1/admin/school/people/students")) return "school.people.student";
        if (path.StartsWith("/api/v1/admin/school/people/account-bindings")) return "school.people.binding";
        if (path.StartsWith("/api/v1/admin/school/teaching/offerings")) return "school.teaching.offering";
        if (path.StartsWith("/api/v1/admin/school/teaching/classes")) return "school.teaching.class";
        if (path.StartsWith("/api/v1/admin/school/teaching/schedules")) return "school.teaching.schedule";
        if (path.StartsWith("/api/v1/admin/school/teaching/enrollments")) return "school.teaching.enrollment";
        if (path.StartsWith("/api/v1/admin/school/student/dormitory")) return "school.student.dormitory";
        if (path.StartsWith("/api/v1/admin/school/student/academic-changes"))
            return httpMethod == "POST" && path.EndsWith("/review") ? "school.student.academic-change.review" : "school.student.academic-change";
        if (path.StartsWith("/api/v1/admin/school/aid/"))
        {
            if (httpMethod == "POST" && path.EndsWith("/publish")) return "school.student.aid.publish";
            if (httpMethod == "POST" && path.EndsWith("/close")) return "school.student.aid.close";
            if (httpMethod == "POST" && path.EndsWith("/review")) return "school.student.aid.review";
            return "school.student.aid";
        }
        if (path.StartsWith("/api/v1/admin/school/student/award-disciplines"))
        {
            if (httpMethod == "POST" && path.EndsWith("/publish")) return "school.student.award-discipline.publish";
            if (httpMethod == "POST" && path.EndsWith("/revoke")) return "school.student.award-discipline.revoke";
            return "school.student.award-discipline";
        }
        if (path.StartsWith("/api/v1/admin/school/training-plans"))
            return httpMethod == "POST" && path.EndsWith("/publish")
                ? "school.student.graduation.plan-publish"
                : "school.student.graduation";
        if (path.StartsWith("/api/v1/admin/school/graduation-checks"))
            return httpMethod == "POST"
                ? "school.student.graduation.check"
                : "school.student.graduation";
        if (path.StartsWith("/api/v1/admin/school/teaching-operation/sessions")) return "school.teaching.session";
        if (path.StartsWith("/api/v1/admin/school/teaching-operation/attendance")) return "school.teaching.attendance";
        if (path.StartsWith("/api/v1/admin/school/teaching-operation/leaves")) return "school.student.leave";
        if (path.StartsWith("/api/v1/admin/school/teaching-operation/exams")) return "school.teaching.exam";
        if (path.StartsWith("/api/v1/admin/school/teaching-operation/grades"))
        {
            if (httpMethod == "POST" && path.EndsWith("/publish")) return "school.grade.publish";
            if (httpMethod == "POST" && path.EndsWith("/correct")) return "school.grade.correct";
            return "school.teaching.grade";
        }
        if (path.StartsWith("/api/v1/admin/workflow/applications"))
        {
            if (httpMethod == "GET") return "workflow.application.view";
            if (httpMethod == "POST" && path.EndsWith("/publish")) return "workflow.application.publish";
            if (httpMethod == "POST" && (path.EndsWith("/validate") || path.EndsWith("/preview")))
                return "workflow.application.view";
            return "workflow.application.edit";
        }
        if (path.StartsWith("/api/v1/admin/workflow/metadata")) return "workflow.application.view";
        if (path.StartsWith("/api/v1/admin/workflow/routes"))
        {
            if (httpMethod == "GET" || (httpMethod == "POST" && path.EndsWith("/resolve-preview")))
                return "workflow.application.view";
            return "workflow.application.edit";
        }
        if (path.StartsWith("/api/v1/admin/workflow")) return "workflow.manage";
        if (path.StartsWith("/api/v1/admin/members")) return "member.manage";
        if (path.StartsWith("/api/v1/admin/jobs")) return "system.job";
        if (path.StartsWith("/api/v1/admin/cloud-disk")) return "cloud-disk.manage";
        if (path.StartsWith("/api/v1/admin/storage")) return "system.storage";

        if (path == "/api/v1/admin/system/users/export" && httpMethod == "POST" ||
            path == "/api/v1/admin/system/users/export-schema" && httpMethod == "GET") return "system.user.export";
        if (path == "/api/v1/admin/system/users/batch-enable" && httpMethod == "POST") return "system.user.batch-enable";
        if (path == "/api/v1/admin/system/users/batch-delete" && httpMethod == "POST") return "system.user.batch-delete";
        if (path.StartsWith("/api/v1/admin/system/users")) return "system.user";
        if (path.StartsWith("/api/v1/admin/system/roles")) return "system.role";
        // 权限目录是角色授权页的数据源，跟角色页同权限；不能落进 menus 的 system.menu。
        if (path.StartsWith("/api/v1/admin/system/menus/permission-catalog")) return "system.role";
        if (path.StartsWith("/api/v1/admin/system/menus")) return "system.menu";
        if (path.StartsWith("/api/v1/admin/system/api-actions")) return "system.api-action";
        if (path.StartsWith("/api/v1/admin/system/orgs")) return "system.org";
        if (path.StartsWith("/api/v1/admin/system/departments")) return "system.department";
        if (path.StartsWith("/api/v1/admin/system/employees")) return "system.employee";
        if (path.StartsWith("/api/v1/admin/system/dicts")) return "system.dict";
        if (path.StartsWith("/api/v1/admin/system/i18n")) return "system.i18n";
        if (path.StartsWith("/api/v1/admin/system/configs")) return "system.config";
        if (path.StartsWith("/api/v1/admin/system/blacklist")) return "system.blacklist";
        if (path.StartsWith("/api/v1/admin/system/login-logs")) return "system.login-log";
        if (path.StartsWith("/api/v1/admin/system/operation-logs")) return "system.operation-log";
        if (path.StartsWith("/api/v1/admin/system/notifications")) return "system.notification";
        if (path.StartsWith("/api/v1/admin/system/reports")) return "system.report";
        if (path.StartsWith("/api/v1/admin/system/grid-layouts")) return "system.layout";
        if (path.StartsWith("/api/v1/admin/feedback")) return "feedback.manage";
        if (path.StartsWith("/api/v1/admin/literature") && path.EndsWith("/status")) return "literature.audit";
        if (path.StartsWith("/api/v1/admin/literature")) return "literature.manage";
        if (path.StartsWith("/api/v1/admin/creative-assets")) return "creative_asset.manage";
        if (path.StartsWith("/api/v1/admin/mods")) return "game.mod.manage";
        return null;
    }

    private static string BuildKey(string method, string url) => $"{method.ToUpperInvariant()} {url}";
}
