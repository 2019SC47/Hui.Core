using Hui.Core.QMS.Admin;
using Hui.Core.QMS.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;

static class DatabaseChecks
{
    public static async Task RunAsync(Action<bool, string> check)
    {
        using var db = new SqlSugarClient(new ConnectionConfig { DbType = DbType.Sqlite, ConnectionString = "Data Source=:memory:", IsAutoCloseConnection = false });
        db.CodeFirst.InitTables<InspectionItem, InspectionPlan, InspectionPlanLine>();
        var work = new FixtureUnitOfWork(db);
        var service = new InspectionAdminService(db, work);
        var orgA = Guid.NewGuid();
        var orgB = Guid.NewGuid();
        var user = Guid.NewGuid();
        var item = await service.SaveItemAsync(orgA, user, new() { Code = " VISUAL ", Name = " 外观 " });
        check(item.Code == "VISUAL" && item.Name == "外观" && item.Revision == 0, "检验项目真实保存并规范化");
        check(await service.GetItemAsync(orgB, item.Id) == null, "项目详情跨组织不可见");
        check((await service.GetItemsAsync(orgB, new())).TotalCount == 0, "项目分页隔离组织");
        check((await service.GetItemsAsync(orgA, new() { Keyword = "外观" })).TotalCount == 1, "项目分页关键字过滤");
        var updated = await service.SaveItemAsync(orgA, user, new() { Id = item.Id, ExpectedRevision = 0, Code = "VISUAL", Name = "外观检查" });
        check(updated.Revision == 1, "编辑项目递增修订号");
        await RejectAsync(() => service.SaveItemAsync(orgA, user, new() { Id = item.Id, ExpectedRevision = 0, Code = "VISUAL", Name = "旧值" }), check, "陈旧项目修订拒绝覆盖");
        await RejectAsync(() => service.SaveItemAsync(orgB, user, new() { Id = item.Id, ExpectedRevision = 1, Code = "VISUAL", Name = "越权" }), check, "跨组织项目更新拒绝");
        await RejectAsync(() => service.SaveItemAsync(orgA, user, new() { Code = "VISUAL", Name = "重复编码" }), check, "同组织项目编码重复拒绝");
        var itemB = await service.SaveItemAsync(orgB, user, new() { Code = "VISUAL", Name = "另一组织项目" });
        var plan = await service.SavePlanAsync(orgA, user, new() { Code = "IQC", Name = "来料外观", Lines = [new() { InspectionItemId = item.Id, AcceptanceCriteria = " 无破损 " }] });
        check(plan.Lines.Count == 1 && plan.Lines[0].AcceptanceCriteria == "无破损", "方案头和明细真实保存并回读");
        check((await service.GetPlanAsync(orgA, plan.Id))?.Lines[0].ItemName == "外观检查", "方案详情批量关联检验项");
        check(await service.GetPlanAsync(orgB, plan.Id) == null, "方案详情跨组织不可见");
        check((await service.GetPlansAsync(orgB, new())).TotalCount == 0, "方案分页隔离组织");
        await RejectAsync(() => service.SavePlanAsync(orgA, user, new() { Code = "BAD", Name = "越权引用", Lines = [new() { InspectionItemId = itemB.Id, AcceptanceCriteria = "无破损" }] }), check, "方案不能引用其他组织项目");
        var revised = await service.SavePlanAsync(orgA, user, new() { Id = plan.Id, ExpectedRevision = 0, Code = "IQC", Name = "新版方案", Lines = [new() { InspectionItemId = item.Id, AcceptanceCriteria = "无破损及划伤" }] });
        check(revised.Revision == 1 && (await service.GetPlanAsync(orgA, plan.Id))?.Lines[0].AcceptanceCriteria == "无破损及划伤", "方案编辑同事务替换明细");
        await RejectAsync(() => service.SavePlanAsync(orgA, user, new() { Id = plan.Id, ExpectedRevision = 0, Code = "IQC", Name = "旧版覆盖", Lines = [new() { InspectionItemId = item.Id, AcceptanceCriteria = "覆盖" }] }), check, "旧方案修订号拒绝覆盖");
        check((await service.GetPlanAsync(orgA, plan.Id))?.Lines[0].AcceptanceCriteria == "无破损及划伤", "并发失败不破坏原方案明细");
        var failed = false;
        db.Aop.OnLogExecuting = (sql, _) =>
        {
            if (sql.StartsWith("INSERT", StringComparison.OrdinalIgnoreCase) && sql.Contains("qms_inspection_plan_line"))
                throw new InvalidOperationException("fixture insert failure");
        };
        try { await service.SavePlanAsync(orgA, user, new() { Id = plan.Id, ExpectedRevision = 1, Code = "IQC", Name = "不能留下的头", Lines = [new() { InspectionItemId = item.Id, AcceptanceCriteria = "失败明细" }] }); }
        catch (Exception) { failed = true; }
        db.Aop.OnLogExecuting = null;
        var afterFailure = await service.GetPlanAsync(orgA, plan.Id);
        check(failed && afterFailure?.Revision == 1 && afterFailure.Name == "新版方案" && afterFailure.Lines[0].AcceptanceCriteria == "无破损及划伤", "明细插入失败回滚方案头和原明细");
        check(!work.IsActive, "失败工作单元已回滚");
    }

    private static async Task RejectAsync<T>(Func<Task<T>> action, Action<bool, string> check, string label)
    {
        try { await action(); }
        catch (UserFriendlyException) { check(true, label); return; }
        throw new InvalidOperationException(label);
    }

    private sealed class FixtureUnitOfWork(ISqlSugarClient db) : IUnitOfWork
    {
        public bool IsActive { get; private set; }
        public async Task BeginAsync(CancellationToken token = default) { await db.Ado.BeginTranAsync(); IsActive = true; }
        public async Task CommitAsync(CancellationToken token = default) { await db.Ado.CommitTranAsync(); IsActive = false; }
        public async Task RollbackAsync(CancellationToken token = default) { await db.Ado.RollbackTranAsync(); IsActive = false; }
        public void OnCommitted(Func<CancellationToken, Task> action) => throw new NotSupportedException();
        public void OnRollback(Func<CancellationToken, Task> action) => throw new NotSupportedException();
        public async ValueTask DisposeAsync() { if (IsActive) await RollbackAsync(); }
    }
}
