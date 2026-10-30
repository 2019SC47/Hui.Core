using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Hui.Core.Identifiers;
using Hui.Core.MES.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.MES;

public sealed class MesOperationService(ISqlSugarClient db, IUnitOfWork unitOfWork) : IMesOperationService, ITransientDependency
{
    public async Task<PageResult<MesOperationTaskDto>> GetMyTasksAsync(Guid orgId, Guid actorUserId, MesOperationQuery input)
    {
        var pageIndex = input.PageIndex < 1 ? 1 : input.PageIndex;
        var pageSize = input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000);
        NormalizeListStatus(input.Status);
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<MesOperationTask>()
            .InnerJoin<MesWorkOrder>((task, order) => task.WorkOrderId == order.Id)
            .Where((task, order) => task.OrgId == orgId && order.OrgId == orgId && task.AssigneeUserId == actorUserId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (task, order) =>
                order.OrderNo.Contains(keyword!) || order.MaterialCode.Contains(keyword!) || order.MaterialName.Contains(keyword!))
            .OrderBy((task, order) => order.UpdatedAt, OrderByType.Desc)
            .OrderBy((task, order) => task.Id, OrderByType.Desc)
            .Select((task, order) => new MesOperationTaskDto
            {
                Id = task.Id,
                WorkOrderId = order.Id,
                OrderNo = order.OrderNo,
                MaterialId = order.MaterialId,
                MaterialCode = order.MaterialCode,
                MaterialName = order.MaterialName,
                Specification = order.Specification,
                BaseUomId = order.BaseUomId,
                PlannedQty = order.PlannedQty,
                OrderRevision = order.Revision,
                OrderNote = order.Note,
                OperationNo = task.OperationNo,
                OperationName = task.OperationName,
                Sequence = task.Sequence,
                AssigneeUserId = task.AssigneeUserId,
                Status = order.Status,
                UpdatedAt = order.UpdatedAt
            })
            .ToPageListAsync(pageIndex, pageSize, total);
        await FillReportsAsync(orgId, rows);
        return new(rows, total.Value, pageIndex, pageSize);
    }

    public async Task<MesOperationTaskDto?> GetMyTaskAsync(Guid orgId, Guid actorUserId, Guid id)
    {
        var row = await db.Queryable<MesOperationTask>()
            .InnerJoin<MesWorkOrder>((task, order) => task.WorkOrderId == order.Id)
            .Where((task, order) => task.OrgId == orgId && order.OrgId == orgId && task.Id == id && task.AssigneeUserId == actorUserId)
            .Select((task, order) => new MesOperationTaskDto
            {
                Id = task.Id,
                WorkOrderId = order.Id,
                OrderNo = order.OrderNo,
                MaterialId = order.MaterialId,
                MaterialCode = order.MaterialCode,
                MaterialName = order.MaterialName,
                Specification = order.Specification,
                BaseUomId = order.BaseUomId,
                PlannedQty = order.PlannedQty,
                OrderRevision = order.Revision,
                OrderNote = order.Note,
                OperationNo = task.OperationNo,
                OperationName = task.OperationName,
                Sequence = task.Sequence,
                AssigneeUserId = task.AssigneeUserId,
                Status = order.Status,
                UpdatedAt = order.UpdatedAt
            })
            .FirstAsync();
        if (row == null) return null;
        await FillReportsAsync(orgId, [row]);
        return row;
    }

    public Task<MesReportResult> SaveReportAsync(Guid orgId, Guid actorUserId, Guid id, SaveMesReportInput input)
    {
        var note = Optional(input.Note);
        var goodQty = RequireNonNegative(input.GoodQty, "合格数量不能为负。", "合格数量小数位过多。", "合格数量过大。");
        var scrapQty = RequireNonNegative(input.ScrapQty, "报废数量不能为负。", "报废数量小数位过多。", "报废数量过大。");
        var reworkQty = RequireNonNegative(input.ReworkQty, "返工数量不能为负。", "返工数量小数位过多。", "返工数量过大。");
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("命令不能为空。");
        if (input.ExpectedRevision < 0) throw new UserFriendlyException("报工草稿已被修改，请刷新后重试。");
        var hash = Hash(id, goodQty, scrapQty, reworkQty, note);
        return InTransactionAsync(() => SaveInTransactionAsync(orgId, actorUserId, id, input, note, goodQty, scrapQty, reworkQty, hash));
    }

    private async Task<MesReportResult> SaveInTransactionAsync(
        Guid orgId, Guid actorUserId, Guid id, SaveMesReportInput input, string? note,
        decimal goodQty, decimal scrapQty, decimal reworkQty, string hash)
    {
        var replay = await db.Queryable<MesCommand>().Where(x => x.OrgId == orgId && x.CommandId == input.CommandId).FirstAsync();
        if (replay != null)
        {
            if (replay.ContentHash != hash || replay.Action != MesActions.Report || replay.TaskId != id)
                throw new UserFriendlyException("同一命令不能用于不同内容。");
            return new MesReportResult
            {
                TaskId = id,
                Revision = replay.ReportRevision ?? 0,
                Status = MesStatuses.Draft,
                Replayed = true
            };
        }

        await RequireEmployeeAsync(orgId, actorUserId);
        var task = await db.Queryable<MesOperationTask>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (task == null || task.AssigneeUserId != actorUserId) throw new UserFriendlyException("这不是你的工序任务。");
        var order = await db.Queryable<MesWorkOrder>().Where(x => x.OrgId == orgId && x.Id == task.WorkOrderId).FirstAsync();
        if (order == null || order.Status != MesStatuses.Draft) throw new UserFriendlyException("工单不存在。");
        var existing = await db.Queryable<MesReportDraft>().Where(x => x.OrgId == orgId && x.TaskId == task.Id).FirstAsync();
        var now = DateTime.UtcNow;
        int revision;
        if (existing == null)
        {
            if (input.ExpectedRevision != 0) throw new UserFriendlyException("报工草稿已被修改，请刷新后重试。");
            revision = 1;
            await db.Insertable(new MesReportDraft(IdGenerator.New())
            {
                OrgId = orgId,
                TaskId = task.Id,
                GoodQty = goodQty,
                ScrapQty = scrapQty,
                ReworkQty = reworkQty,
                Note = note,
                Revision = revision,
                CreatedBy = actorUserId,
                CreatedAt = now,
                UpdatedAt = now
            }).ExecuteCommandAsync();
        }
        else
        {
            var updated = await db.Updateable<MesReportDraft>()
                .SetColumns(x => x.GoodQty == goodQty)
                .SetColumns(x => x.ScrapQty == scrapQty)
                .SetColumns(x => x.ReworkQty == reworkQty)
                .SetColumns(x => x.Revision == input.ExpectedRevision + 1)
                .SetColumns(x => x.UpdatedBy == actorUserId)
                .SetColumns(x => x.UpdatedAt == now)
                .Where(x => x.Id == existing.Id && x.OrgId == orgId && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (updated == 0) throw new UserFriendlyException("报工草稿已被修改，请刷新后重试。");
            await SetReportNoteAsync(existing.Id, note);
            revision = input.ExpectedRevision + 1;
        }

        await db.Insertable(new MesCommand(IdGenerator.New())
        {
            OrgId = orgId,
            CommandId = input.CommandId,
            WorkOrderId = order.Id,
            TaskId = task.Id,
            Action = MesActions.Report,
            OrderRevision = order.Revision,
            ReportRevision = revision,
            ContentHash = hash,
            CreatedBy = actorUserId,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return new MesReportResult { TaskId = task.Id, Revision = revision, Status = MesStatuses.Draft };
    }

    private async Task FillReportsAsync(Guid orgId, List<MesOperationTaskDto> rows)
    {
        if (rows.Count == 0) return;
        var taskIds = rows.Select(x => x.Id).ToList();
        var reports = await db.Queryable<MesReportDraft>().Where(x => x.OrgId == orgId && taskIds.Contains(x.TaskId)).ToListAsync();
        var userIds = rows.Select(x => x.AssigneeUserId).Distinct().ToList();
        var names = await db.Queryable<SEmployee>().Where(x => x.OrgId == orgId && userIds.Contains(x.UserId))
            .Select(x => new { x.UserId, x.Name }).ToListAsync();
        var reportByTask = reports.ToDictionary(x => x.TaskId);
        var nameByUser = names.GroupBy(x => x.UserId).ToDictionary(x => x.Key, x => x.First().Name);
        foreach (var row in rows)
        {
            row.AssigneeName = nameByUser.GetValueOrDefault(row.AssigneeUserId);
            if (!reportByTask.TryGetValue(row.Id, out var report)) continue;
            row.ReportRevision = report.Revision;
            row.GoodQty = report.GoodQty;
            row.ScrapQty = report.ScrapQty;
            row.ReworkQty = report.ReworkQty;
            row.ReportNote = report.Note;
        }
    }

    private async Task SetReportNoteAsync(Guid reportId, string? note)
    {
        var update = db.Updateable<MesReportDraft>().Where(x => x.Id == reportId);
        if (note == null) await update.SetColumns(x => x.Note == null).ExecuteCommandAsync();
        else await update.SetColumns(x => x.Note == note).ExecuteCommandAsync();
    }

    private async Task RequireEmployeeAsync(Guid orgId, Guid userId)
    {
        if (!await db.Queryable<SEmployee>().AnyAsync(x => x.OrgId == orgId && x.UserId == userId && x.State == 1))
            throw new UserFriendlyException("你不是当前组织的在职员工。");
    }

    private static string? NormalizeListStatus(string? status)
    {
        if (string.IsNullOrWhiteSpace(status)) return null;
        if (status.Trim() != MesStatuses.Draft) throw new UserFriendlyException("状态不正确。");
        return MesStatuses.Draft;
    }

    private static string? Optional(string? value)
    {
        var text = value?.Trim();
        if (string.IsNullOrEmpty(text)) return null;
        if (text.Length > 500) throw new UserFriendlyException("备注过长。");
        return text;
    }

    private static decimal RequireNonNegative(decimal value, string negative, string scale, string huge)
    {
        if (value < 0) throw new UserFriendlyException(negative);
        if (value >= 100000000000000m) throw new UserFriendlyException(huge);
        if (decimal.Round(value, 4, MidpointRounding.AwayFromZero) != value)
            throw new UserFriendlyException(scale);
        return value;
    }

    private static string Hash(Guid taskId, decimal goodQty, decimal scrapQty, decimal reworkQty, string? note)
    {
        var body = string.Join('\n', new[]
        {
            MesActions.Report,
            taskId.ToString("N"),
            goodQty.ToString("0.0000", CultureInfo.InvariantCulture),
            scrapQty.ToString("0.0000", CultureInfo.InvariantCulture),
            reworkQty.ToString("0.0000", CultureInfo.InvariantCulture),
            note ?? string.Empty
        });
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(body))).ToLowerInvariant();
    }

    private async Task<T> InTransactionAsync<T>(Func<Task<T>> action)
    {
        var ownsTransaction = !unitOfWork.IsActive;
        if (ownsTransaction) await unitOfWork.BeginAsync();
        try
        {
            var result = await action();
            if (ownsTransaction) await unitOfWork.CommitAsync();
            return result;
        }
        catch
        {
            if (ownsTransaction) await unitOfWork.RollbackAsync();
            throw;
        }
    }
}
