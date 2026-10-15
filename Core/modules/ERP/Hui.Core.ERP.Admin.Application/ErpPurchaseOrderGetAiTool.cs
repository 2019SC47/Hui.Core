using System.Globalization;
using System.Text.Json;
using Hui.Core.AI;
using Hui.Core.System.Authorization;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

[ExposeServices(typeof(IAiTool))]
public sealed class ErpPurchaseOrderGetAiTool(
    ISqlSugarClient db,
    UserPermissionService permissions,
    ErpPurchaseOrderAdminService orders) : IAiTool, ITransientDependency
{
    public const string Code = "erp.purchase_order.get";
    public const string PermissionCode = "erp.purchase.order";
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public AiToolDescriptor Descriptor { get; } = new(
        Code,
        "读取采购订单",
        "读取当前组织内一张采购订单的最小只读事实，用于解释订单状态、供应商、日期和物料订购数量。",
        """{"type":"object","additionalProperties":false,"required":["orderId"],"properties":{"orderId":{"type":"string","format":"uuid"}}}""",
        "CONFIDENTIAL",
        true,
        [PermissionCode]);

    public async Task<AiToolResult> ExecuteAsync(
        AiToolContext context,
        string argumentsJson,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (!context.OrgId.HasValue) throw new UserFriendlyException("当前 AI Tool 需要组织上下文。");
        var orderId = ParseOrderId(argumentsJson);

        await EnsureAccessAsync(context.UserId, context.OrgId.Value, cancellationToken);
        var source = await orders.GetAssistantSourceAsync(context.OrgId.Value, orderId)
            ?? throw new UserFriendlyException("采购订单不存在或无法查看。");
        cancellationToken.ThrowIfCancellationRequested();

        return new(
            JsonSerializer.Serialize(source, JsonOptions),
            "CONFIDENTIAL",
            Code,
            "erp.purchase_order",
            orderId,
            source.Revision.ToString(CultureInfo.InvariantCulture));
    }

    public async Task<bool> IsResultCurrentAsync(
        AiToolContext context,
        string argumentsJson,
        AiToolResult previousResult,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (!context.OrgId.HasValue) throw new UserFriendlyException("当前 AI Tool 需要组织上下文。");
        var orderId = ParseOrderId(argumentsJson);
        if (previousResult.TargetId != orderId || previousResult.TargetType != "erp.purchase_order")
            throw new UserFriendlyException("采购订单 Tool 复验目标无效。");

        await EnsureAccessAsync(context.UserId, context.OrgId.Value, cancellationToken);
        var revision = await db.Queryable<Hui.Core.ERP.Entities.ErpPurchaseOrder>()
            .Where(x => x.OrgId == context.OrgId.Value && x.Id == orderId)
            .Select(x => (int?)x.Revision)
            .FirstAsync();
        if (!revision.HasValue) throw new UserFriendlyException("采购订单不存在或无法查看。");
        return string.Equals(
            previousResult.Revision,
            revision.Value.ToString(CultureInfo.InvariantCulture),
            StringComparison.Ordinal);
    }

    private static Guid ParseOrderId(string argumentsJson)
    {
        try
        {
            using var document = JsonDocument.Parse(argumentsJson);
            var root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Object
                || root.EnumerateObject().Count() != 1
                || !root.TryGetProperty("orderId", out var value)
                || value.ValueKind != JsonValueKind.String
                || !Guid.TryParse(value.GetString(), out var orderId)
                || orderId == Guid.Empty)
                throw new JsonException();
            return orderId;
        }
        catch (JsonException)
        {
            throw new UserFriendlyException("采购订单 Tool 参数无效。");
        }
    }

    private async Task EnsureAccessAsync(Guid userId, Guid orgId, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var employee = await db.Queryable<SEmployee, SUser, SOrg>((employee, user, org) =>
                employee.UserId == user.Id && employee.OrgId == org.Id)
            .Where((employee, user, org) => employee.UserId == userId && employee.OrgId == orgId
                && employee.State == 1 && user.State == 1 && org.Enabled)
            .Select((employee, user, org) => employee).FirstAsync();
        if (employee == null) throw new UserFriendlyException("当前组织的员工身份不可用。");

        var deptIds = new[] { employee.DeptId, employee.TopDeptId }.Distinct().ToArray();
        if (await db.Queryable<SDepartment>().CountAsync(x => x.OrgId == orgId && x.Enabled && deptIds.Contains(x.Id)) != deptIds.Length)
            throw new UserFriendlyException("当前员工所属部门不可用。");
        if (!await permissions.HasPermissionCodeAsync(userId, PermissionCode))
            throw new UserFriendlyException("你没有查看采购订单的权限。");
        cancellationToken.ThrowIfCancellationRequested();
    }
}
