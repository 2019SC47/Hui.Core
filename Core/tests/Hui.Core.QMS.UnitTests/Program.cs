using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Hui.Core.QMS.Admin;
using Hui.Core.QMS.Admin.Controllers;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using SqlSugar;
using Volo.Abp;

var checks = 0;
void Check(bool value, string label)
{
    if (!value) throw new InvalidOperationException(label);
    checks++;
    Console.WriteLine("PASS " + label);
}
bool Valid(object input)
{
    return Validator.TryValidateObject(input, new ValidationContext(input), [], true);
}
var validItem = new SaveInspectionItemInput { Code = "DIMENSION", Name = "尺寸", MeasurementType = "quantitative", Unit = "mm" };
Check(Valid(validItem), "定量项目带单位有效");
Check(!Valid(new SaveInspectionItemInput { Code = "DIMENSION", Name = "尺寸", MeasurementType = "quantitative" }), "定量项目缺单位拒绝");
Check(Valid(new SaveInspectionItemInput { Code = "VISUAL", Name = "外观", MeasurementType = "qualitative" }), "定性项目不要求单位");
Check(!Valid(new SaveInspectionItemInput { Code = "VISUAL", Name = "外观", MeasurementType = "unknown" }), "未知检验类型拒绝");
Check(!Valid(new SaveInspectionItemInput { Code = " ", Name = "外观" }), "空白业务编码拒绝");
Check(!Valid(new SaveInspectionItemInput { Id = Guid.NewGuid(), Code = "VISUAL", Name = "外观" }), "编辑必须携带修订号");
Check(!Valid(new SaveInspectionItemInput { Id = Guid.Empty, Code = "VISUAL", Name = "外观", ExpectedRevision = 0 }), "空对象ID拒绝");
Check(!Valid(new SaveInspectionPlanInput { Code = "IQC", Name = "来料" }), "空方案行拒绝");
var itemId = Guid.NewGuid();
Check(!Valid(new SaveInspectionPlanInput { Code = "IQC", Name = "来料", Lines = [new() { InspectionItemId = itemId, AcceptanceCriteria = "无损伤" }, new() { InspectionItemId = itemId, AcceptanceCriteria = "无划痕" }] }), "重复项目拒绝而非静默合并");
Check(!Valid(new SaveInspectionPlanInput { Code = "IQC", Name = "来料", Lines = [new() { InspectionItemId = itemId, AcceptanceCriteria = " " }] }), "空验收标准拒绝");
Check(!Valid(new SaveInspectionPlanInput { Code = "IQC", Name = "来料", Lines = [new() { InspectionItemId = Guid.Empty, AcceptanceCriteria = "无损伤" }] }), "方案行空项目ID拒绝");
Check(Valid(new SaveInspectionPlanInput { Code = "IQC", Name = "来料", Lines = [new() { InspectionItemId = itemId, AcceptanceCriteria = "无损伤" }] }), "有效方案可保存");
var db = new SqlSugarClient(new ConnectionConfig { DbType = DbType.PostgreSQL, ConnectionString = "Host=127.0.0.1;Database=unused;Username=unused;Password=unused", IsAutoCloseConnection = true });
var service = new InspectionAdminService(db, new NoDatabaseUnitOfWork());
try { await service.GetItemsAsync(Guid.Empty, new()); throw new InvalidOperationException("missing org accepted"); }
catch (UnauthorizedAccessException) { Check(true, "应用层无组织拒绝且不访问数据库"); }
try { await service.SaveItemAsync(Guid.NewGuid(), Guid.NewGuid(), new() { Code = " ", Name = "外观" }); throw new InvalidOperationException("invalid input accepted"); }
catch (UserFriendlyException) { Check(true, "应用层写入口输入失败返回业务错误"); }
var controller = new InspectionAdminController(service) { ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() } };
try { await controller.GetItemsAsync(new()); throw new InvalidOperationException("missing claim accepted"); }
catch (UnauthorizedAccessException) { Check(true, "HTTP组织取服务器Claim，未登录不可通过"); }
Check(typeof(SaveInspectionPlanInput).GetProperty("OrgId") == null, "客户端不能通过请求覆盖组织");
Check(typeof(SaveInspectionItemInput).GetProperty("CreatedBy") == null, "客户端不能伪造操作者");
await DatabaseChecks.RunAsync(Check);
Console.WriteLine($"PASS {checks} checks; SQLite fixture exercised; PostgreSQL/Host/JWT not exercised");

sealed class NoDatabaseUnitOfWork : Hui.Core.UnitOfWork.IUnitOfWork
{
    public bool IsActive => false;
    public Task BeginAsync(CancellationToken token = default) => throw new InvalidOperationException("Unexpected transaction");
    public Task CommitAsync(CancellationToken token = default) => throw new InvalidOperationException("Unexpected commit");
    public Task RollbackAsync(CancellationToken token = default) => Task.CompletedTask;
    public void OnCommitted(Func<CancellationToken, Task> action) => throw new NotSupportedException();
    public void OnRollback(Func<CancellationToken, Task> action) => throw new NotSupportedException();
    public ValueTask DisposeAsync() => ValueTask.CompletedTask;
}
