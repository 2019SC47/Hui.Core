using Hui.Core.ERP.Entities;
using Hui.Core.WMS;
using Hui.Core.WMS.Admin;
using Hui.Core.WMS.Entities;
using SqlSugar;
using Volo.Abp;

static class DatabaseChecks
{
    public static async Task RunAsync(Action<bool, string> check)
    {
        using var db = new SqlSugarClient(new ConnectionConfig { DbType = DbType.Sqlite, ConnectionString = "Data Source=:memory:", IsAutoCloseConnection = false });
        db.CodeFirst.InitTables<WmsLocation, WmsPutawayDraft, ErpWarehouse, ErpMaterial, ErpGoodsReceipt>();
        db.CodeFirst.InitTables<ErpGoodsReceiptItem>();
        var admin = new WmsAdminService(db);
        var mobile = new WmsMobilePutawayService(db);
        var orgA = Guid.NewGuid();
        var orgB = Guid.NewGuid();
        var user = Guid.NewGuid();
        var now = DateTime.UtcNow;
        var warehouseA = Guid.NewGuid();
        var warehouseB = Guid.NewGuid();
        var warehouseOther = Guid.NewGuid();
        var materialA = Guid.NewGuid();
        var materialOther = Guid.NewGuid();
        await db.Insertable(new List<ErpWarehouse>
        {
            new() { Id = warehouseA, OrgId = orgA, Code = "WH-A", Name = "一号仓", Enabled = true, CreatedBy = user, CreatedAt = now },
            new() { Id = warehouseB, OrgId = orgA, Code = "WH-B", Name = "停用仓", Enabled = false, CreatedBy = user, CreatedAt = now },
            new() { Id = warehouseOther, OrgId = orgB, Code = "WH-O", Name = "外部仓", Enabled = true, CreatedBy = user, CreatedAt = now }
        }).ExecuteCommandAsync();
        await db.Insertable(new List<ErpMaterial>
        {
            new() { Id = materialA, OrgId = orgA, Code = "M-001", Name = "螺栓", Specification = "M8", BaseUomId = Guid.NewGuid(), CreatedBy = user, CreatedAt = now },
            new() { Id = materialOther, OrgId = orgB, Code = "M-001", Name = "外部螺栓", BaseUomId = Guid.NewGuid(), CreatedBy = user, CreatedAt = now }
        }).ExecuteCommandAsync();
        var receiptA = Guid.NewGuid();
        var receiptDraft = Guid.NewGuid();
        var receiptOther = Guid.NewGuid();
        await db.Insertable(new List<ErpGoodsReceipt>
        {
            new() { Id = receiptA, OrgId = orgA, ReceiptNo = "GR-001", PurchaseOrderId = Guid.NewGuid(), WarehouseId = warehouseA, ReceiptDate = now.Date, Status = "CONFIRMED", Revision = 1, CreatedBy = user, CreatedAt = now },
            new() { Id = receiptDraft, OrgId = orgA, ReceiptNo = "GR-002", PurchaseOrderId = Guid.NewGuid(), WarehouseId = warehouseA, ReceiptDate = now.Date, Status = "DRAFT", Revision = 0, CreatedBy = user, CreatedAt = now },
            new() { Id = receiptOther, OrgId = orgB, ReceiptNo = "GR-009", PurchaseOrderId = Guid.NewGuid(), WarehouseId = warehouseOther, ReceiptDate = now.Date, Status = "CONFIRMED", Revision = 1, CreatedBy = user, CreatedAt = now }
        }).ExecuteCommandAsync();
        var itemPending = Guid.NewGuid();
        var itemDone = Guid.NewGuid();
        var itemDraft = Guid.NewGuid();
        var itemOther = Guid.NewGuid();
        await db.Insertable(new List<ErpGoodsReceiptItem>
        {
            new() { Id = itemPending, ReceiptId = receiptA, LineNo = 1, OrderItemId = Guid.NewGuid(), MaterialId = materialA, ArrivedQty = 10, AcceptedQty = 10, StockedQty = 4, UnitCost = 1 },
            new() { Id = itemDone, ReceiptId = receiptA, LineNo = 2, OrderItemId = Guid.NewGuid(), MaterialId = materialA, ArrivedQty = 5, AcceptedQty = 5, StockedQty = 5, UnitCost = 1 },
            new() { Id = itemDraft, ReceiptId = receiptDraft, LineNo = 1, OrderItemId = Guid.NewGuid(), MaterialId = materialA, ArrivedQty = 10, AcceptedQty = 10, StockedQty = 0, UnitCost = 1 },
            new() { Id = itemOther, ReceiptId = receiptOther, LineNo = 1, OrderItemId = Guid.NewGuid(), MaterialId = materialOther, ArrivedQty = 10, AcceptedQty = 10, StockedQty = 0, UnitCost = 1 }
        }).ExecuteCommandAsync();

        var warehouseOptions = await admin.GetWarehouseOptionsAsync(orgA, new());
        check(warehouseOptions.Count == 2 && warehouseOptions[0].Code == "WH-A" && warehouseOptions[1].Code == "WH-B" && !warehouseOptions[1].Enabled,
            "仓库选项按编码排序并包含停用仓库");
        check((await admin.GetWarehouseOptionsAsync(orgB, new())).Single().Code == "WH-O", "仓库选项隔离组织");
        check((await admin.GetWarehouseOptionsAsync(orgA, new() { Keyword = "停用" })).Single().Code == "WH-B", "仓库选项按关键字过滤");

        var locationA = await admin.SaveLocationAsync(orgA, user, new() { WarehouseId = warehouseA, ZoneCode = " A ", Code = " A-01 ", Name = " 一号位 " });
        check(locationA.ZoneCode == "A" && locationA.Code == "A-01" && locationA.Name == "一号位" && locationA.Revision == 0, "库位真实保存并规范化");
        check(locationA.WarehouseCode == "WH-A" && locationA.WarehouseName == "一号仓", "库位返回仓库标签");
        var locationB = await admin.SaveLocationAsync(orgA, user, new() { WarehouseId = warehouseB, ZoneCode = "A", Code = "A-01", Name = "停用仓相同编码" });
        check(locationB.Id != locationA.Id, "不同仓库允许相同库位编码");
        var locationDisabled = await admin.SaveLocationAsync(orgA, user, new() { WarehouseId = warehouseA, ZoneCode = "A", Code = "A-02", Name = "停用库位", Enabled = false });
        await admin.SaveLocationAsync(orgA, user, new() { WarehouseId = warehouseB, ZoneCode = "B", Code = "B-01", Name = "停用仓 B 区" });
        await RejectAsync(() => admin.SaveLocationAsync(orgA, user, new() { WarehouseId = warehouseA, ZoneCode = "A", Code = "A-01", Name = "重复" }), check, "同仓库库位编码重复拒绝");
        await RejectAsync(() => admin.SaveLocationAsync(orgB, user, new() { WarehouseId = warehouseA, ZoneCode = "A", Code = "A-03", Name = "越权" }), check, "库位不能挂到其他组织仓库");
        var updated = await admin.SaveLocationAsync(orgA, user, new() { Id = locationA.Id, ExpectedRevision = 0, WarehouseId = warehouseA, ZoneCode = "A", Code = "A-01", Name = "一号位改" });
        check(updated.Revision == 1 && updated.Name == "一号位改", "编辑库位递增修订号");
        await RejectAsync(() => admin.SaveLocationAsync(orgA, user, new() { Id = locationA.Id, ExpectedRevision = 0, WarehouseId = warehouseA, ZoneCode = "A", Code = "A-01", Name = "旧值" }), check, "陈旧库位修订拒绝覆盖");
        await RejectAsync(() => admin.SaveLocationAsync(orgA, user, new() { Id = locationA.Id, ExpectedRevision = 1, WarehouseId = warehouseB, ZoneCode = "A", Code = "A-01", Name = "换仓" }), check, "库位所属仓库不能修改");
        await RejectAsync(() => admin.SaveLocationAsync(orgB, user, new() { Id = locationA.Id, ExpectedRevision = 1, WarehouseId = warehouseA, ZoneCode = "A", Code = "A-01", Name = "越权改" }), check, "跨组织库位更新拒绝");
        check((await admin.GetLocationsAsync(orgB, new())).TotalCount == 0, "库位分页隔离组织");
        check((await admin.GetLocationsAsync(orgA, new() { Keyword = "改" })).TotalCount == 1, "库位分页关键字过滤");
        check((await admin.GetLocationsAsync(orgA, new() { Enabled = false })).Items.Single().Id == locationDisabled.Id, "库位分页状态过滤");
        var available = await admin.GetAvailableLocationsAsync(orgA, new() { WarehouseId = warehouseA });
        check(available.TotalCount == 1 && available.Items[0].Id == locationA.Id, "可用库位只返回启用库位");
        await RejectAsync(() => admin.GetAvailableLocationsAsync(orgA, new() { WarehouseId = warehouseB }), check, "停用仓库不能查询可用库位");
        await RejectAsync(() => admin.GetAvailableLocationsAsync(orgB, new() { WarehouseId = warehouseA }), check, "可用库位跨组织拒绝");
        var zonesA = await admin.GetLocationZonesAsync(orgA, new() { WarehouseId = warehouseA });
        check(zonesA.Count == 1 && zonesA[0].ZoneCode == "A" && zonesA[0].LocationCount == 2, "库区选项按仓库聚合库位数量");
        var zonesB = await admin.GetLocationZonesAsync(orgA, new() { WarehouseId = warehouseB });
        check(zonesB.Count == 2 && zonesB[0].ZoneCode == "A" && zonesB[1].ZoneCode == "B" && zonesB[1].LocationCount == 1, "库区选项按编码排序");
        check((await admin.GetLocationZonesAsync(orgB, new() { WarehouseId = warehouseOther })).Count == 0, "库区选项隔离组织");
        await RejectAsync(() => admin.GetLocationZonesAsync(orgB, new() { WarehouseId = warehouseA }), check, "库区选项跨组织仓库拒绝");
        await RejectAsync(() => admin.GetLocationZonesAsync(orgA, new() { WarehouseId = Guid.Empty }), check, "库区选项必须选择仓库");

        var tasks = await admin.GetPutawayTasksAsync(orgA, new());
        check(tasks.TotalCount == 1 && tasks.Items[0].Id == itemPending && tasks.Items[0].PendingQty == 6, "待上架任务只取已确认收货的未上架行");
        check(tasks.Items[0].ReceiptNo == "GR-001" && tasks.Items[0].MaterialName == "螺栓" && tasks.Items[0].WarehouseName == "一号仓", "待上架任务返回收货与物料标签");
        check((await admin.GetPutawayTasksAsync(orgA, new() { WarehouseId = warehouseB })).TotalCount == 0, "待上架任务按仓库过滤");
        check((await admin.GetPutawayTasksAsync(orgA, new() { Keyword = "M-001" })).TotalCount == 1, "待上架任务按关键字过滤");
        await RejectAsync(() => admin.GetPutawayTasksAsync(orgA, new() { Status = "DONE" }), check, "未定义任务状态拒绝");
        check(await admin.GetPutawayTaskAsync(orgB, itemPending) == null, "待上架任务详情跨组织不可见");
        check(await admin.GetPutawayTaskAsync(orgA, itemDone) == null, "已全部上架的行不再产生任务");
        check(await admin.GetPutawayTaskAsync(orgA, itemDraft) == null, "未确认收货不产生任务");
        var detail = await admin.GetPutawayTaskAsync(orgA, itemPending);
        check(detail?.Draft == null && detail!.SuggestedLocations.Count == 1 && detail.SuggestedLocations[0].Id == locationA.Id, "任务详情给出启用库位候选且无草稿");

        var mobileTasks = await mobile.GetTasksAsync(orgA, new());
        check(mobileTasks.TotalCount == 1 && mobileTasks.Items[0].Id == itemPending && !mobileTasks.Items[0].HasDraft, "工作端待上架列表同源且尚无草稿");
        var mobileTasksOrgB = await mobile.GetTasksAsync(orgB, new());
        check(mobileTasksOrgB.TotalCount == 1 && mobileTasksOrgB.Items[0].Id == itemOther, "工作端待上架列表隔离组织");
        check(await mobile.GetTaskAsync(orgB, itemPending) == null, "工作端任务详情跨组织不可见");

        var command = Guid.NewGuid();
        var saved = await mobile.SaveDraftAsync(orgA, user, itemPending, new() { TargetLocationId = locationA.Id, Quantity = 6, CommandId = command, ExpectedRevision = 0 });
        check(saved.Revision == 0 && saved.Id != Guid.Empty && !saved.Replayed, "上架草稿真实保存");
        var stockedQty = await db.Queryable<ErpGoodsReceiptItem>().Where(x => x.Id == itemPending).Select(x => x.StockedQty).FirstAsync();
        check(stockedQty == 4, "上架草稿不改变ERP库存数量");
        var replayed = await mobile.SaveDraftAsync(orgA, user, itemPending, new() { TargetLocationId = locationA.Id, Quantity = 6, CommandId = command, ExpectedRevision = 0 });
        check(replayed.Replayed && replayed.Id == saved.Id && replayed.Revision == 0, "同一命令重放返回原草稿");
        await RejectAsync(() => mobile.SaveDraftAsync(orgA, user, itemPending, new() { TargetLocationId = locationA.Id, Quantity = 5, CommandId = command, ExpectedRevision = 0 }), check, "同一命令不同内容拒绝");
        await RejectAsync(() => mobile.SaveDraftAsync(orgA, user, itemPending, new() { TargetLocationId = locationA.Id, Quantity = 7, CommandId = Guid.NewGuid(), ExpectedRevision = 0 }), check, "上架数量超过待上架量拒绝");
        await RejectAsync(() => mobile.SaveDraftAsync(orgA, user, itemPending, new() { TargetLocationId = locationDisabled.Id, Quantity = 1, CommandId = Guid.NewGuid(), ExpectedRevision = 0 }), check, "停用库位不能作为上架目标");
        await RejectAsync(() => mobile.SaveDraftAsync(orgA, user, itemPending, new() { TargetLocationId = locationB.Id, Quantity = 1, CommandId = Guid.NewGuid(), ExpectedRevision = 0 }), check, "其他仓库库位不能作为上架目标");
        await RejectAsync(() => mobile.SaveDraftAsync(orgB, user, itemPending, new() { TargetLocationId = locationA.Id, Quantity = 1, CommandId = Guid.NewGuid(), ExpectedRevision = 0 }), check, "跨组织保存上架草稿拒绝");
        await RejectAsync(() => mobile.SaveDraftAsync(orgA, user, itemDone, new() { TargetLocationId = locationA.Id, Quantity = 1, CommandId = Guid.NewGuid(), ExpectedRevision = 0 }), check, "已上架行不能保存草稿");
        await RejectAsync(() => mobile.SaveDraftAsync(orgA, user, itemPending, new() { TargetLocationId = locationA.Id, Quantity = 5, CommandId = Guid.NewGuid(), ExpectedRevision = 1 }), check, "陈旧草稿修订拒绝覆盖");
        var revised = await mobile.SaveDraftAsync(orgA, user, itemPending, new() { TargetLocationId = locationA.Id, Quantity = 5, Note = " 靠通道 ", CommandId = Guid.NewGuid(), ExpectedRevision = 0 });
        check(revised.Revision == 1 && revised.Quantity == 5, "编辑上架草稿递增修订号");
        var mobileDetail = await mobile.GetTaskAsync(orgA, itemPending);
        check(mobileDetail?.Draft?.TargetLocationCode == "A-01" && mobileDetail.Draft.Quantity == 5 && mobileDetail.Draft.Note == "靠通道", "工作端详情回读草稿与目标库位");
        check(mobileDetail!.HasDraft && mobileDetail.DraftQuantity == 5, "工作端详情草稿摘要一致");
        var refreshed = await mobile.GetTasksAsync(orgA, new());
        check(refreshed.Items[0].HasDraft && refreshed.Items[0].DraftQuantity == 5, "工作端列表带出草稿摘要");
        await db.Deleteable<WmsPutawayDraft>().Where(x => x.OrgId == orgA && x.SourceItemId == itemPending).ExecuteCommandAsync();
        await RejectAsync(() => mobile.SaveDraftAsync(orgA, user, itemPending, new() { TargetLocationId = locationA.Id, Quantity = 1, CommandId = Guid.NewGuid(), ExpectedRevision = 1 }), check, "草稿不存在时非零修订拒绝");
    }

    private static async Task RejectAsync<T>(Func<Task<T>> action, Action<bool, string> check, string label)
    {
        try { await action(); }
        catch (UserFriendlyException) { check(true, label); return; }
        throw new InvalidOperationException(label);
    }
}
