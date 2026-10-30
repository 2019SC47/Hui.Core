using System.ComponentModel.DataAnnotations;
using Hui.Core.WMS;
using Hui.Core.WMS.Admin;
using Hui.Core.WMS.Controllers;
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
bool Valid(object input) =>
    Validator.TryValidateObject(input, new ValidationContext(input), [], true);

Check(Valid(new SaveWmsLocationInput { WarehouseId = Guid.NewGuid(), ZoneCode = "A", Code = "A-01", Name = "A区一号" }), "库位必填项齐全可保存");
Check(!Valid(new SaveWmsLocationInput { WarehouseId = Guid.Empty, ZoneCode = "A", Code = "A-01", Name = "A区一号" }), "库位缺仓库拒绝");
Check(!Valid(new SaveWmsLocationInput { WarehouseId = Guid.NewGuid(), ZoneCode = " ", Code = "A-01", Name = "A区一号" }), "库位空库区拒绝");
Check(!Valid(new SaveWmsLocationInput { WarehouseId = Guid.NewGuid(), ZoneCode = "A", Code = "A-01", Name = "A区一号", Capacity = -1 }), "库位负容量拒绝");
Check(!Valid(new SaveWmsLocationInput { Id = Guid.NewGuid(), WarehouseId = Guid.NewGuid(), ZoneCode = "A", Code = "A-01", Name = "A区一号" }), "编辑库位必须携带修订号");

Check(!Valid(new SaveWmsPutawayDraftInput { TargetLocationId = Guid.NewGuid(), Quantity = 1, CommandId = Guid.Empty }), "草稿缺命令ID拒绝");
Check(!Valid(new SaveWmsPutawayDraftInput { TargetLocationId = Guid.Empty, Quantity = 1, CommandId = Guid.NewGuid() }), "草稿缺目标库位拒绝");
Check(!Valid(new SaveWmsPutawayDraftInput { TargetLocationId = Guid.NewGuid(), Quantity = 0, CommandId = Guid.NewGuid() }), "草稿零数量拒绝");
Check(Valid(new SaveWmsPutawayDraftInput { TargetLocationId = Guid.NewGuid(), Quantity = 1, CommandId = Guid.NewGuid(), ExpectedRevision = 0 }), "有效草稿输入通过校验");

var unusedDb = new SqlSugarClient(new ConnectionConfig
{
    DbType = DbType.PostgreSQL,
    ConnectionString = "Host=127.0.0.1;Database=unused;Username=unused;Password=unused",
    IsAutoCloseConnection = true
});
var adminService = new Hui.Core.WMS.Admin.WmsAdminService(unusedDb);
var mobileService = new WmsMobilePutawayService(unusedDb);
try { await adminService.GetLocationsAsync(Guid.Empty, new()); throw new InvalidOperationException("missing org accepted"); }
catch (UnauthorizedAccessException) { Check(true, "管理端库位查询无组织拒绝且不访问数据库"); }
try { await mobileService.GetTasksAsync(Guid.Empty, new()); throw new InvalidOperationException("missing org accepted"); }
catch (UnauthorizedAccessException) { Check(true, "工作端待上架查询无组织拒绝且不访问数据库"); }
try { await mobileService.SaveDraftAsync(Guid.NewGuid(), Guid.Empty, Guid.NewGuid(), new() { TargetLocationId = Guid.NewGuid(), Quantity = 1, CommandId = Guid.NewGuid() }); throw new InvalidOperationException("missing user accepted"); }
catch (UnauthorizedAccessException) { Check(true, "工作端草稿保存缺操作者拒绝"); }
try { await adminService.SaveLocationAsync(Guid.NewGuid(), Guid.NewGuid(), new() { WarehouseId = Guid.NewGuid(), ZoneCode = " ", Code = "A-01", Name = "A区一号" }); throw new InvalidOperationException("invalid input accepted"); }
catch (UserFriendlyException) { Check(true, "管理端库位写入口非法输入返回业务错误"); }

var adminController = new Hui.Core.WMS.Admin.Controllers.WmsAdminController(adminService)
    { ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() } };
try { await adminController.GetLocationsAsync(new()); throw new InvalidOperationException("missing claim accepted"); }
catch (UnauthorizedAccessException) { Check(true, "管理端从服务器Claim取组织，未登录不可通过"); }
var mobileController = new WmsMobileController(mobileService)
    { ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() } };
try { await mobileController.SaveDraftAsync(Guid.NewGuid(), new() { TargetLocationId = Guid.NewGuid(), Quantity = 1, CommandId = Guid.NewGuid() }); throw new InvalidOperationException("missing claim accepted"); }
catch (UnauthorizedAccessException) { Check(true, "工作端从服务器Claim取组织与操作者"); }

Check(typeof(SaveWmsLocationInput).GetProperty("OrgId") == null, "客户端不能通过库位请求覆盖组织");
Check(typeof(SaveWmsLocationInput).GetProperty("CreatedBy") == null, "客户端不能伪造库位创建人");
Check(typeof(SaveWmsPutawayDraftInput).GetProperty("OrgId") == null, "客户端不能通过草稿请求覆盖组织");
Check(typeof(SaveWmsPutawayDraftInput).GetProperty("CreatedBy") == null, "客户端不能伪造草稿创建人");

await DatabaseChecks.RunAsync(Check);
Console.WriteLine($"PASS {checks} checks; SQLite fixture exercised; PostgreSQL/Host/JWT not exercised");
