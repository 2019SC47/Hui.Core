using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Storage.Entities;
using Hui.Core.System.Entities;
using Hui.Core.TMS.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.TMS.Admin;

public sealed class TmsAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITmsAdminService, ITransientDependency
{
    private const int MaxPods = 10;

    public async Task<PageResult<TmsConsignmentDto>> GetListAsync(Guid orgId, TmsConsignmentQuery input)
    {
        var pageIndex = input.PageIndex < 1 ? 1 : input.PageIndex;
        var pageSize = input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000);
        NormalizeListStatus(input.Status);
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<TmsConsignment>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.DeliveryId.HasValue, x => x.DeliveryId == input.DeliveryId!.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x =>
                x.ConsignmentNo.Contains(keyword!) || x.DeliveryNo.Contains(keyword!) || (x.CarrierName != null && x.CarrierName.Contains(keyword!)))
            .OrderByDescending(x => x.UpdatedAt)
            .OrderByDescending(x => x.CreatedAt)
            .OrderByDescending(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        return new(await MapAsync(rows), total.Value, pageIndex, pageSize);
    }

    public async Task<TmsConsignmentDetailDto?> GetAsync(Guid orgId, Guid id)
    {
        var row = await db.Queryable<TmsConsignment>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (row == null) return null;
        var mapped = (await MapAsync([row])).Single();
        var tracks = await db.Queryable<TmsTrackEvent>()
            .Where(x => x.OrgId == orgId && x.ConsignmentId == row.Id)
            .OrderBy(x => x.OccurredAt)
            .OrderBy(x => x.Id)
            .ToListAsync();
        var pods = await db.Queryable<TmsPod>().Where(x => x.ConsignmentId == row.Id).OrderBy(x => x.SortOrder).ToListAsync();
        var names = await LoadNamesAsync(orgId, tracks.Select(x => x.CreatedBy).Distinct().ToList());
        return new TmsConsignmentDetailDto
        {
            Id = mapped.Id,
            ConsignmentNo = mapped.ConsignmentNo,
            DeliveryId = mapped.DeliveryId,
            DeliveryNo = mapped.DeliveryNo,
            DeliveryStatus = mapped.DeliveryStatus,
            CarrierName = mapped.CarrierName,
            Note = mapped.Note,
            Revision = mapped.Revision,
            TrackGuard = mapped.TrackGuard,
            Status = mapped.Status,
            TrackCount = mapped.TrackCount,
            PodCount = mapped.PodCount,
            CreatedAt = mapped.CreatedAt,
            UpdatedAt = mapped.UpdatedAt,
            Tracks = tracks.Select(track => new TmsTrackDto
            {
                Id = track.Id,
                OccurredAt = track.OccurredAt,
                Place = track.Place,
                EventCode = track.EventCode,
                Note = track.Note,
                CreatedBy = track.CreatedBy,
                CreatedByName = names.GetValueOrDefault(track.CreatedBy),
                CreatedAt = track.CreatedAt
            }).ToList(),
            Pods = pods.Select(pod => new TmsPodDto
            {
                FileId = pod.FileId,
                FileName = pod.FileName,
                FileSize = pod.FileSize,
                SortOrder = pod.SortOrder
            }).ToList()
        };
    }

    public Task<TmsConsignmentResult> SaveAsync(Guid orgId, Guid actorUserId, SaveTmsConsignmentInput input)
    {
        var no = RequireText(input.ConsignmentNo, 50, "委托号不能为空。", "委托号过长。");
        var carrier = Optional(input.CarrierName, 100, "承运名称过长。");
        var note = Optional(input.Note, 500, "备注过长。");
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("命令不能为空。");
        if (input.DeliveryId == Guid.Empty) throw new UserFriendlyException("发运单不存在。");
        var action = input.Id.HasValue ? TmsActions.Update : TmsActions.Create;
        var hash = Hash(action, input.DeliveryId, no, carrier, note, null);
        return InTransactionAsync(() => SaveInTransactionAsync(orgId, actorUserId, input, no, carrier, note, hash));
    }

    public Task<TmsTrackResult> AppendTrackAsync(Guid orgId, Guid actorUserId, Guid id, AppendTmsTrackInput input)
    {
        var place = RequireText(input.Place, 200, "地点不能为空。", "地点过长。");
        var code = input.EventCode?.Trim().ToLowerInvariant() ?? string.Empty;
        if (!TmsEventCodes.IsKnown(code)) throw new UserFriendlyException("轨迹事件不正确。");
        var note = Optional(input.Note, 500, "备注过长。");
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("命令不能为空。");
        if (input.ExpectedTrackGuard < 0) throw new UserFriendlyException("轨迹已被修改，请刷新后重试。");
        var occurredAt = ToUtc(input.OccurredAt);
        var hash = Hash(TmsActions.Track, id, code, place, note, occurredAt.ToString("O", CultureInfo.InvariantCulture));
        return InTransactionAsync(() => TrackInTransactionAsync(orgId, actorUserId, id, input, place, code, note, occurredAt, hash));
    }

    public Task<TmsConsignmentResult> SavePodsAsync(Guid orgId, Guid actorUserId, Guid id, SaveTmsPodsInput input)
    {
        var pods = NormalizePods(input.Pods);
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("命令不能为空。");
        if (input.ExpectedRevision < 1) throw new UserFriendlyException("委托已被修改，请刷新后重试。");
        var hash = Hash(TmsActions.Pod, id, string.Join(",", pods.Select(x => x.FileId.ToString("N") + ":" + x.SortOrder)), null, null, null);
        return InTransactionAsync(() => PodInTransactionAsync(orgId, actorUserId, id, input, pods, hash));
    }

    private async Task<TmsConsignmentResult> SaveInTransactionAsync(
        Guid orgId, Guid actorUserId, SaveTmsConsignmentInput input, string no, string? carrier, string? note, string hash)
    {
        var replay = await FindCommandAsync(orgId, input.CommandId);
        if (replay != null)
        {
            if (replay.ContentHash != hash || replay.Action is TmsActions.Track or TmsActions.Pod)
                throw new UserFriendlyException("同一命令不能用于不同内容。");
            return new TmsConsignmentResult { Id = replay.ConsignmentId, Revision = replay.ConsignmentRevision, Status = TmsStatuses.Draft, Replayed = true };
        }

        await RequireEmployeeAsync(orgId, actorUserId);
        if (!input.Id.HasValue)
        {
            if (input.ExpectedRevision != 0) throw new UserFriendlyException("委托已被修改，请刷新后重试。");
            var delivery = await db.Queryable<ErpDelivery>().Where(x => x.Id == input.DeliveryId && x.OrgId == orgId).FirstAsync();
            if (delivery == null) throw new UserFriendlyException("发运单不存在。");
            if (await db.Queryable<TmsConsignment>().AnyAsync(x => x.OrgId == orgId && x.DeliveryId == delivery.Id))
                throw new UserFriendlyException("该发运单已有运输委托。");
            if (await db.Queryable<TmsConsignment>().AnyAsync(x => x.OrgId == orgId && x.ConsignmentNo == no))
                throw new UserFriendlyException("委托号已存在。");
            var now = DateTime.UtcNow;
            var row = new TmsConsignment(IdGenerator.New())
            {
                OrgId = orgId,
                ConsignmentNo = no,
                DeliveryId = delivery.Id,
                DeliveryNo = delivery.DeliveryNo,
                DeliveryStatus = delivery.Status,
                CarrierName = carrier,
                Note = note,
                Revision = 1,
                TrackGuard = 0,
                Status = TmsStatuses.Draft,
                CreatedBy = actorUserId,
                CreatedAt = now,
                UpdatedAt = now
            };
            await db.Insertable(row).ExecuteCommandAsync();
            await InsertCommandAsync(orgId, actorUserId, input.CommandId, row.Id, TmsActions.Create, 1, null, null, hash, now);
            return new TmsConsignmentResult { Id = row.Id, Revision = 1, Status = TmsStatuses.Draft };
        }

        var current = await db.Queryable<TmsConsignment>().Where(x => x.OrgId == orgId && x.Id == input.Id.Value).FirstAsync();
        if (current == null) throw new UserFriendlyException("委托不存在。");
        if (current.DeliveryId != input.DeliveryId) throw new UserFriendlyException("发运单不能修改。");
        if (current.ConsignmentNo != no) throw new UserFriendlyException("委托号不能修改。");
        var nowUpdate = DateTime.UtcNow;
        var updated = await db.Updateable<TmsConsignment>()
            .SetColumns(x => x.Revision == input.ExpectedRevision + 1)
            .SetColumns(x => x.UpdatedBy == actorUserId)
            .SetColumns(x => x.UpdatedAt == nowUpdate)
            .Where(x => x.Id == current.Id && x.OrgId == orgId && x.Revision == input.ExpectedRevision && x.Status == TmsStatuses.Draft)
            .ExecuteCommandAsync();
        if (updated == 0) throw new UserFriendlyException("委托已被修改，请刷新后重试。");
        await SetNullableAsync(current.Id, carrier, note);
        await InsertCommandAsync(orgId, actorUserId, input.CommandId, current.Id, TmsActions.Update, input.ExpectedRevision + 1, null, null, hash, nowUpdate);
        return new TmsConsignmentResult { Id = current.Id, Revision = input.ExpectedRevision + 1, Status = TmsStatuses.Draft };
    }

    private async Task<TmsTrackResult> TrackInTransactionAsync(
        Guid orgId, Guid actorUserId, Guid id, AppendTmsTrackInput input, string place, string code, string? note, DateTime occurredAt, string hash)
    {
        var replay = await FindCommandAsync(orgId, input.CommandId);
        if (replay != null)
        {
            if (replay.ContentHash != hash || replay.Action != TmsActions.Track || replay.ConsignmentId != id)
                throw new UserFriendlyException("同一命令不能用于不同内容。");
            return new TmsTrackResult
            {
                ConsignmentId = id,
                EventId = replay.EventId ?? Guid.Empty,
                TrackGuard = replay.TrackGuard ?? 0,
                Replayed = true
            };
        }

        await RequireEmployeeAsync(orgId, actorUserId);
        var current = await db.Queryable<TmsConsignment>().Where(x => x.OrgId == orgId && x.Id == id && x.Status == TmsStatuses.Draft).FirstAsync();
        if (current == null) throw new UserFriendlyException("委托不存在。");
        var bumped = await db.Updateable<TmsConsignment>()
            .SetColumns(x => x.TrackGuard == input.ExpectedTrackGuard + 1)
            .Where(x => x.Id == current.Id && x.OrgId == orgId && x.TrackGuard == input.ExpectedTrackGuard)
            .ExecuteCommandAsync();
        if (bumped == 0) throw new UserFriendlyException("轨迹已被修改，请刷新后重试。");
        var last = await db.Queryable<TmsTrackEvent>().Where(x => x.ConsignmentId == current.Id)
            .OrderByDescending(x => x.OccurredAt).OrderByDescending(x => x.Id).FirstAsync();
        if (last != null && occurredAt < last.OccurredAt) throw new UserFriendlyException("轨迹时间不能早于已有事件。");
        if (await db.Queryable<TmsTrackEvent>().AnyAsync(x => x.ConsignmentId == current.Id && x.OccurredAt == occurredAt && x.EventCode == code))
            throw new UserFriendlyException("轨迹事件已存在。");
        var now = DateTime.UtcNow;
        var track = new TmsTrackEvent(IdGenerator.New())
        {
            OrgId = orgId,
            ConsignmentId = current.Id,
            OccurredAt = occurredAt,
            Place = place,
            EventCode = code,
            Note = note,
            CreatedBy = actorUserId,
            CreatedAt = now
        };
        await db.Insertable(track).ExecuteCommandAsync();
        await InsertCommandAsync(orgId, actorUserId, input.CommandId, current.Id, TmsActions.Track, current.Revision, input.ExpectedTrackGuard + 1, track.Id, hash, now);
        return new TmsTrackResult { ConsignmentId = current.Id, EventId = track.Id, TrackGuard = input.ExpectedTrackGuard + 1 };
    }

    private async Task<TmsConsignmentResult> PodInTransactionAsync(
        Guid orgId, Guid actorUserId, Guid id, SaveTmsPodsInput input, List<TmsPodInput> pods, string hash)
    {
        var replay = await FindCommandAsync(orgId, input.CommandId);
        if (replay != null)
        {
            if (replay.ContentHash != hash || replay.Action != TmsActions.Pod || replay.ConsignmentId != id)
                throw new UserFriendlyException("同一命令不能用于不同内容。");
            return new TmsConsignmentResult { Id = id, Revision = replay.ConsignmentRevision, Status = TmsStatuses.Draft, Replayed = true };
        }

        await RequireEmployeeAsync(orgId, actorUserId);
        var current = await db.Queryable<TmsConsignment>().Where(x => x.OrgId == orgId && x.Id == id && x.Status == TmsStatuses.Draft).FirstAsync();
        if (current == null) throw new UserFriendlyException("委托不存在。");
        var files = await LoadFilesAsync(actorUserId, pods);
        var now = DateTime.UtcNow;
        var updated = await db.Updateable<TmsConsignment>()
            .SetColumns(x => x.Revision == input.ExpectedRevision + 1)
            .SetColumns(x => x.UpdatedBy == actorUserId)
            .SetColumns(x => x.UpdatedAt == now)
            .Where(x => x.Id == current.Id && x.OrgId == orgId && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (updated == 0) throw new UserFriendlyException("委托已被修改，请刷新后重试。");
        await db.Deleteable<TmsPod>().Where(x => x.ConsignmentId == current.Id).ExecuteCommandAsync();
        if (pods.Count > 0)
        {
            var rows = pods.Select(pod =>
            {
                var file = files[pod.FileId];
                return new TmsPod(IdGenerator.New())
                {
                    OrgId = orgId,
                    ConsignmentId = current.Id,
                    FileId = file.Id,
                    FileName = file.OriginalName,
                    FileSize = file.FileSize,
                    SortOrder = pod.SortOrder
                };
            }).ToList();
            await db.Insertable(rows).ExecuteCommandAsync();
        }
        await InsertCommandAsync(orgId, actorUserId, input.CommandId, current.Id, TmsActions.Pod, input.ExpectedRevision + 1, null, null, hash, now);
        return new TmsConsignmentResult { Id = current.Id, Revision = input.ExpectedRevision + 1, Status = TmsStatuses.Draft };
    }

    private async Task<List<TmsConsignmentDto>> MapAsync(List<TmsConsignment> rows)
    {
        if (rows.Count == 0) return [];
        var ids = rows.Select(x => x.Id).ToList();
        var tracks = await db.Queryable<TmsTrackEvent>().Where(x => ids.Contains(x.ConsignmentId)).Select(x => x.ConsignmentId).ToListAsync();
        var pods = await db.Queryable<TmsPod>().Where(x => ids.Contains(x.ConsignmentId)).Select(x => x.ConsignmentId).ToListAsync();
        return rows.Select(row => new TmsConsignmentDto
        {
            Id = row.Id,
            ConsignmentNo = row.ConsignmentNo,
            DeliveryId = row.DeliveryId,
            DeliveryNo = row.DeliveryNo,
            DeliveryStatus = row.DeliveryStatus,
            CarrierName = row.CarrierName,
            Note = row.Note,
            Revision = row.Revision,
            TrackGuard = row.TrackGuard,
            Status = row.Status,
            TrackCount = tracks.Count(x => x == row.Id),
            PodCount = pods.Count(x => x == row.Id),
            CreatedAt = row.CreatedAt,
            UpdatedAt = row.UpdatedAt
        }).ToList();
    }

    private async Task SetNullableAsync(Guid id, string? carrier, string? note)
    {
        var carrierUpdate = db.Updateable<TmsConsignment>().Where(x => x.Id == id);
        if (carrier == null) await carrierUpdate.SetColumns(x => x.CarrierName == null).ExecuteCommandAsync();
        else await carrierUpdate.SetColumns(x => x.CarrierName == carrier).ExecuteCommandAsync();
        var noteUpdate = db.Updateable<TmsConsignment>().Where(x => x.Id == id);
        if (note == null) await noteUpdate.SetColumns(x => x.Note == null).ExecuteCommandAsync();
        else await noteUpdate.SetColumns(x => x.Note == note).ExecuteCommandAsync();
    }

    private async Task<Dictionary<Guid, FileStorage>> LoadFilesAsync(Guid actorUserId, List<TmsPodInput> pods)
    {
        if (pods.Count == 0) return [];
        var ids = pods.Select(x => x.FileId).ToList();
        var files = await db.Queryable<FileStorage>().Where(x => ids.Contains(x.Id)).ToListAsync();
        if (files.Count != ids.Count || files.Any(x => x.CreatedBy != actorUserId && !x.IsPublic))
            throw new UserFriendlyException("回单不存在或你没有使用权限。");
        return files.ToDictionary(x => x.Id);
    }

    private Task InsertCommandAsync(Guid orgId, Guid actorUserId, Guid commandId, Guid consignmentId, string action, int revision, int? trackGuard, Guid? eventId, string hash, DateTime createdAt) =>
        db.Insertable(new TmsCommand(IdGenerator.New())
        {
            OrgId = orgId,
            CommandId = commandId,
            ConsignmentId = consignmentId,
            Action = action,
            ConsignmentRevision = revision,
            TrackGuard = trackGuard,
            EventId = eventId,
            ContentHash = hash,
            CreatedBy = actorUserId,
            CreatedAt = createdAt
        }).ExecuteCommandAsync();

    private async Task<TmsCommand?> FindCommandAsync(Guid orgId, Guid commandId) =>
        await db.Queryable<TmsCommand>().Where(x => x.OrgId == orgId && x.CommandId == commandId).FirstAsync();

    private async Task RequireEmployeeAsync(Guid orgId, Guid userId)
    {
        if (!await db.Queryable<SEmployee>().AnyAsync(x => x.OrgId == orgId && x.UserId == userId && x.State == 1))
            throw new UserFriendlyException("你不是当前组织的在职员工。");
    }

    private async Task<Dictionary<Guid, string>> LoadNamesAsync(Guid orgId, List<Guid> userIds)
    {
        if (userIds.Count == 0) return [];
        var employees = await db.Queryable<SEmployee>().Where(x => x.OrgId == orgId && userIds.Contains(x.UserId))
            .Select(x => new { x.UserId, x.Name }).ToListAsync();
        return employees.GroupBy(x => x.UserId).ToDictionary(x => x.Key, x => x.First().Name);
    }

    private static List<TmsPodInput> NormalizePods(List<TmsPodInput>? pods)
    {
        var rows = pods ?? [];
        if (rows.Count > MaxPods) throw new UserFriendlyException("回单不能超过10个。");
        if (rows.Any(x => x.FileId == Guid.Empty)) throw new UserFriendlyException("回单不存在或你没有使用权限。");
        if (rows.Select(x => x.FileId).Distinct().Count() != rows.Count) throw new UserFriendlyException("回单不能重复。");
        if (rows.Any(x => x.SortOrder < 0) || rows.Select(x => x.SortOrder).Distinct().Count() != rows.Count)
            throw new UserFriendlyException("回单排序不正确。");
        return rows.OrderBy(x => x.SortOrder).ToList();
    }

    private static string? NormalizeListStatus(string? status)
    {
        if (string.IsNullOrWhiteSpace(status)) return null;
        if (status.Trim() != TmsStatuses.Draft) throw new UserFriendlyException("状态不正确。");
        return TmsStatuses.Draft;
    }

    private static string RequireText(string? value, int max, string empty, string tooLong)
    {
        var text = value?.Trim() ?? string.Empty;
        if (text.Length == 0) throw new UserFriendlyException(empty);
        if (text.Length > max) throw new UserFriendlyException(tooLong);
        return text;
    }

    private static string? Optional(string? value, int max, string tooLong)
    {
        var text = value?.Trim();
        if (string.IsNullOrEmpty(text)) return null;
        if (text.Length > max) throw new UserFriendlyException(tooLong);
        return text;
    }

    private static DateTime ToUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
    };

    private static string Hash(string action, Guid id, string first, string? second, string? third, string? fourth)
    {
        var body = string.Join('\n', new[] { action, id.ToString("N"), first, second ?? string.Empty, third ?? string.Empty, fourth ?? string.Empty });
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
