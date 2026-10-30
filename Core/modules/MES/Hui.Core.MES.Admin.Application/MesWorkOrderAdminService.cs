using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.MES.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.MES.Admin;

public sealed class MesWorkOrderAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : IMesWorkOrderAdminService, ITransientDependency
{
    public async Task<PageResult<MesWorkOrderDto>> GetListAsync(Guid orgId, MesWorkOrderQuery input)
    {
        var pageIndex = input.PageIndex < 1 ? 1 : input.PageIndex;
        var pageSize = input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000);
        NormalizeListStatus(input.Status);
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<MesWorkOrder>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.MaterialId.HasValue, x => x.MaterialId == input.MaterialId!.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x =>
                x.OrderNo.Contains(keyword!) || x.MaterialCode.Contains(keyword!) || x.MaterialName.Contains(keyword!))
            .OrderByDescending(x => x.UpdatedAt)
            .OrderByDescending(x => x.CreatedAt)
            .OrderByDescending(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        return new(await MapAsync(orgId, rows), total.Value, pageIndex, pageSize);
    }

    public async Task<MesWorkOrderDto?> GetAsync(Guid orgId, Guid id)
    {
        var row = await db.Queryable<MesWorkOrder>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (row == null) return null;
        return (await MapAsync(orgId, [row])).Single();
    }

    public Task<MesWorkOrderResult> SaveAsync(Guid orgId, Guid actorUserId, SaveMesWorkOrderInput input)
    {
        var orderNo = RequireText(input.OrderNo, 50, "工单号不能为空。", "工单号过长。");
        var operationNo = RequireText(input.OperationNo, 50, "工序号不能为空。", "工序号过长。");
        var operationName = RequireText(input.OperationName, 100, "工序名称不能为空。", "工序名称过长。");
        var note = Optional(input.Note);
        var plannedQty = RequirePlan(input.PlannedQty);
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("命令不能为空。");
        if (input.AssigneeUserId == Guid.Empty) throw new UserFriendlyException("负责人不是当前组织的在职员工。");
        var action = input.Id.HasValue ? MesActions.Update : MesActions.Create;
        var hash = Hash(action, input.MaterialId, orderNo, plannedQty, operationNo, operationName, input.AssigneeUserId, note);
        return InTransactionAsync(() => SaveInTransactionAsync(
            orgId, actorUserId, input, orderNo, operationNo, operationName, note, plannedQty, hash));
    }

    private async Task<MesWorkOrderResult> SaveInTransactionAsync(
        Guid orgId, Guid actorUserId, SaveMesWorkOrderInput input, string orderNo, string operationNo,
        string operationName, string? note, decimal plannedQty, string hash)
    {
        var replay = await FindCommandAsync(orgId, input.CommandId);
        if (replay != null)
        {
            if (replay.ContentHash != hash || replay.Action == MesActions.Report)
                throw new UserFriendlyException("同一命令不能用于不同内容。");
            return Result(replay, true);
        }

        await RequireEmployeeAsync(orgId, actorUserId, "你不是当前组织的在职员工。");
        await RequireEmployeeAsync(orgId, input.AssigneeUserId, "负责人不是当前组织的在职员工。");
        if (!input.Id.HasValue)
        {
            if (input.ExpectedRevision != 0) throw new UserFriendlyException("工单已被修改，请刷新后重试。");
            if (input.MaterialId == Guid.Empty) throw new UserFriendlyException("物料不存在。");
            var material = await db.Queryable<ErpMaterial>().Where(x => x.Id == input.MaterialId && x.OrgId == orgId).FirstAsync();
            if (material == null) throw new UserFriendlyException("物料不存在。");
            if (await db.Queryable<MesWorkOrder>().AnyAsync(x => x.OrgId == orgId && x.OrderNo == orderNo))
                throw new UserFriendlyException("工单号已存在。");

            var now = DateTime.UtcNow;
            var order = new MesWorkOrder(IdGenerator.New())
            {
                OrgId = orgId,
                OrderNo = orderNo,
                MaterialId = material.Id,
                MaterialCode = material.Code,
                MaterialName = material.Name,
                Specification = material.Specification,
                BaseUomId = material.BaseUomId,
                PlannedQty = plannedQty,
                Revision = 1,
                Status = MesStatuses.Draft,
                Note = note,
                CreatedBy = actorUserId,
                CreatedAt = now,
                UpdatedAt = now
            };
            var task = new MesOperationTask(IdGenerator.New())
            {
                OrgId = orgId,
                WorkOrderId = order.Id,
                OperationNo = operationNo,
                OperationName = operationName,
                Sequence = 10,
                AssigneeUserId = input.AssigneeUserId,
                Revision = 1,
                CreatedBy = actorUserId,
                CreatedAt = now,
                UpdatedAt = now
            };
            await db.Insertable(order).ExecuteCommandAsync();
            await db.Insertable(task).ExecuteCommandAsync();
            await InsertCommandAsync(orgId, actorUserId, input.CommandId, order.Id, task.Id, MesActions.Create, 1, null, hash, now);
            return new MesWorkOrderResult { Id = order.Id, TaskId = task.Id, Revision = 1, Status = MesStatuses.Draft };
        }

        var current = await db.Queryable<MesWorkOrder>().Where(x => x.OrgId == orgId && x.Id == input.Id.Value).FirstAsync();
        if (current == null) throw new UserFriendlyException("工单不存在。");
        if (current.MaterialId != input.MaterialId) throw new UserFriendlyException("物料不能修改。");
        if (current.OrderNo != orderNo) throw new UserFriendlyException("工单号不能修改。");
        var currentTask = await db.Queryable<MesOperationTask>().Where(x => x.OrgId == orgId && x.WorkOrderId == current.Id).FirstAsync();
        if (currentTask == null) throw new UserFriendlyException("工序任务不存在。");
        var nowUpdate = DateTime.UtcNow;
        var updated = await db.Updateable<MesWorkOrder>()
            .SetColumns(x => x.PlannedQty == plannedQty)
            .SetColumns(x => x.Revision == input.ExpectedRevision + 1)
            .SetColumns(x => x.UpdatedBy == actorUserId)
            .SetColumns(x => x.UpdatedAt == nowUpdate)
            .Where(x => x.Id == current.Id && x.OrgId == orgId && x.Revision == input.ExpectedRevision && x.Status == MesStatuses.Draft)
            .ExecuteCommandAsync();
        if (updated == 0) throw new UserFriendlyException("工单已被修改，请刷新后重试。");
        await SetNoteAsync(current.Id, note);
        await db.Updateable<MesOperationTask>()
            .SetColumns(x => x.OperationNo == operationNo)
            .SetColumns(x => x.OperationName == operationName)
            .SetColumns(x => x.AssigneeUserId == input.AssigneeUserId)
            .SetColumns(x => x.Revision == currentTask.Revision + 1)
            .SetColumns(x => x.UpdatedBy == actorUserId)
            .SetColumns(x => x.UpdatedAt == nowUpdate)
            .Where(x => x.Id == currentTask.Id && x.OrgId == orgId)
            .ExecuteCommandAsync();
        await InsertCommandAsync(orgId, actorUserId, input.CommandId, current.Id, currentTask.Id, MesActions.Update, input.ExpectedRevision + 1, null, hash, nowUpdate);
        return new MesWorkOrderResult
        {
            Id = current.Id,
            TaskId = currentTask.Id,
            Revision = input.ExpectedRevision + 1,
            Status = MesStatuses.Draft
        };
    }

    private async Task<List<MesWorkOrderDto>> MapAsync(Guid orgId, List<MesWorkOrder> rows)
    {
        if (rows.Count == 0) return [];
        var orderIds = rows.Select(x => x.Id).ToList();
        var tasks = await db.Queryable<MesOperationTask>().Where(x => x.OrgId == orgId && orderIds.Contains(x.WorkOrderId)).ToListAsync();
        var taskIds = tasks.Select(x => x.Id).ToList();
        var reports = taskIds.Count == 0
            ? []
            : await db.Queryable<MesReportDraft>().Where(x => x.OrgId == orgId && taskIds.Contains(x.TaskId)).ToListAsync();
        var names = await LoadNamesAsync(orgId, tasks.Select(x => x.AssigneeUserId).Distinct().ToList());
        var taskByOrder = tasks.ToDictionary(x => x.WorkOrderId);
        var reportByTask = reports.ToDictionary(x => x.TaskId);
        return rows.Select(order =>
        {
            taskByOrder.TryGetValue(order.Id, out var task);
            MesReportDraft? report = null;
            if (task != null) reportByTask.TryGetValue(task.Id, out report);
            return new MesWorkOrderDto
            {
                Id = order.Id,
                OrderNo = order.OrderNo,
                MaterialId = order.MaterialId,
                MaterialCode = order.MaterialCode,
                MaterialName = order.MaterialName,
                Specification = order.Specification,
                BaseUomId = order.BaseUomId,
                PlannedQty = order.PlannedQty,
                Revision = order.Revision,
                Status = order.Status,
                Note = order.Note,
                TaskId = task?.Id ?? Guid.Empty,
                OperationNo = task?.OperationNo ?? string.Empty,
                OperationName = task?.OperationName ?? string.Empty,
                Sequence = task?.Sequence ?? 0,
                AssigneeUserId = task?.AssigneeUserId ?? Guid.Empty,
                AssigneeName = task == null ? null : names.GetValueOrDefault(task.AssigneeUserId),
                ReportRevision = report?.Revision ?? 0,
                GoodQty = report?.GoodQty,
                ScrapQty = report?.ScrapQty,
                ReworkQty = report?.ReworkQty,
                ReportNote = report?.Note,
                CreatedAt = order.CreatedAt,
                UpdatedAt = order.UpdatedAt
            };
        }).ToList();
    }

    private async Task SetNoteAsync(Guid orderId, string? note)
    {
        var update = db.Updateable<MesWorkOrder>().Where(x => x.Id == orderId);
        if (note == null) await update.SetColumns(x => x.Note == null).ExecuteCommandAsync();
        else await update.SetColumns(x => x.Note == note).ExecuteCommandAsync();
    }

    private Task InsertCommandAsync(Guid orgId, Guid actorUserId, Guid commandId, Guid orderId, Guid taskId, string action, int orderRevision, int? reportRevision, string hash, DateTime createdAt) =>
        db.Insertable(new MesCommand(IdGenerator.New())
        {
            OrgId = orgId,
            CommandId = commandId,
            WorkOrderId = orderId,
            TaskId = taskId,
            Action = action,
            OrderRevision = orderRevision,
            ReportRevision = reportRevision,
            ContentHash = hash,
            CreatedBy = actorUserId,
            CreatedAt = createdAt
        }).ExecuteCommandAsync();

    private async Task<MesCommand?> FindCommandAsync(Guid orgId, Guid commandId) =>
        await db.Queryable<MesCommand>().Where(x => x.OrgId == orgId && x.CommandId == commandId).FirstAsync();

    private async Task RequireEmployeeAsync(Guid orgId, Guid userId, string message)
    {
        if (!await db.Queryable<SEmployee>().AnyAsync(x => x.OrgId == orgId && x.UserId == userId && x.State == 1))
            throw new UserFriendlyException(message);
    }

    private async Task<Dictionary<Guid, string>> LoadNamesAsync(Guid orgId, List<Guid> userIds)
    {
        if (userIds.Count == 0) return [];
        var employees = await db.Queryable<SEmployee>().Where(x => x.OrgId == orgId && userIds.Contains(x.UserId))
            .Select(x => new { x.UserId, x.Name }).ToListAsync();
        return employees.GroupBy(x => x.UserId).ToDictionary(x => x.Key, x => x.First().Name);
    }

    private static string? NormalizeListStatus(string? status)
    {
        if (string.IsNullOrWhiteSpace(status)) return null;
        if (status.Trim() != MesStatuses.Draft) throw new UserFriendlyException("状态不正确。");
        return MesStatuses.Draft;
    }

    private static string RequireText(string? value, int max, string empty, string tooLong)
    {
        var text = value?.Trim() ?? string.Empty;
        if (text.Length == 0) throw new UserFriendlyException(empty);
        if (text.Length > max) throw new UserFriendlyException(tooLong);
        return text;
    }

    private static string? Optional(string? value)
    {
        var text = value?.Trim();
        if (string.IsNullOrEmpty(text)) return null;
        if (text.Length > 500) throw new UserFriendlyException("备注过长。");
        return text;
    }

    private static decimal RequirePlan(decimal value)
    {
        if (value <= 0) throw new UserFriendlyException("计划数量必须大于0。");
        if (value >= 100000000000000m) throw new UserFriendlyException("计划数量过大。");
        if (decimal.Round(value, 4, MidpointRounding.AwayFromZero) != value)
            throw new UserFriendlyException("计划数量小数位过多。");
        return value;
    }

    private static string Hash(string action, Guid materialId, string orderNo, decimal plannedQty, string operationNo, string operationName, Guid assigneeUserId, string? note)
    {
        var body = string.Join('\n', new[]
        {
            action,
            materialId.ToString("N"),
            orderNo,
            plannedQty.ToString("0.0000", CultureInfo.InvariantCulture),
            operationNo,
            operationName,
            assigneeUserId.ToString("N"),
            note ?? string.Empty
        });
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(body))).ToLowerInvariant();
    }

    private static MesWorkOrderResult Result(MesCommand command, bool replayed) => new()
    {
        Id = command.WorkOrderId,
        TaskId = command.TaskId ?? Guid.Empty,
        Revision = command.OrderRevision,
        Status = MesStatuses.Draft,
        Replayed = replayed
    };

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
