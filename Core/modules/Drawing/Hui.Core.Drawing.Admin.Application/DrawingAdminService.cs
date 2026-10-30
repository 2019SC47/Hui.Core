using System.Security.Cryptography;
using System.Text;
using Hui.Core.Drawing.Entities;
using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Storage.Entities;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Drawing.Admin;

public sealed class DrawingAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : IDrawingAdminService, ITransientDependency
{
    private const int MaxAttachments = 20;

    public async Task<PageResult<DrawingSheetDto>> GetListAsync(Guid orgId, DrawingQuery input)
    {
        var pageIndex = input.PageIndex < 1 ? 1 : input.PageIndex;
        var pageSize = input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000);
        NormalizeListStatus(input.Status);
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<DrawingSheet>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.MaterialId.HasValue, x => x.MaterialId == input.MaterialId!.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x =>
                x.DrawingNo.Contains(keyword!) || x.MaterialCode.Contains(keyword!) || x.MaterialName.Contains(keyword!))
            .OrderByDescending(x => x.UpdatedAt)
            .OrderByDescending(x => x.CreatedAt)
            .OrderByDescending(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        var dtos = await MapSheetsAsync(orgId, rows);
        return new(dtos, total.Value, pageIndex, pageSize);
    }

    public async Task<DrawingSheetDetailDto?> GetAsync(Guid orgId, Guid id)
    {
        var sheet = await db.Queryable<DrawingSheet>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (sheet == null) return null;
        var mapped = (await MapSheetsAsync(orgId, [sheet])).Single();
        var revisions = await db.Queryable<DrawingRevision>()
            .Where(x => x.OrgId == orgId && x.SheetId == sheet.Id)
            .OrderByDescending(x => x.RevisionNo)
            .ToListAsync();
        var revisionIds = revisions.Select(x => x.Id).ToList();
        var attachments = revisionIds.Count == 0
            ? []
            : await db.Queryable<DrawingAttachment>().Where(x => revisionIds.Contains(x.RevisionId)).OrderBy(x => x.SortOrder).ToListAsync();
        var names = await LoadNamesAsync(orgId, revisions.Select(x => x.CreatedBy).Distinct().ToList());
        return new DrawingSheetDetailDto
        {
            Id = mapped.Id,
            MaterialId = mapped.MaterialId,
            DrawingNo = mapped.DrawingNo,
            MaterialCode = mapped.MaterialCode,
            MaterialName = mapped.MaterialName,
            Specification = mapped.Specification,
            Revision = mapped.Revision,
            RevisionNo = mapped.RevisionNo,
            Status = mapped.Status,
            AttachmentCount = mapped.AttachmentCount,
            Note = mapped.Note,
            CreatedBy = mapped.CreatedBy,
            CreatedByName = mapped.CreatedByName,
            CreatedAt = mapped.CreatedAt,
            UpdatedAt = mapped.UpdatedAt,
            Revisions = revisions.Select(revision => new DrawingRevisionDto
            {
                Id = revision.Id,
                RevisionNo = revision.RevisionNo,
                Status = revision.Status,
                Note = revision.Note,
                CreatedBy = revision.CreatedBy,
                CreatedByName = names.GetValueOrDefault(revision.CreatedBy),
                CreatedAt = revision.CreatedAt,
                Attachments = attachments.Where(x => x.RevisionId == revision.Id).Select(ToAttachmentDto).ToList()
            }).ToList()
        };
    }

    public Task<DrawingCommandResult> SaveAsync(Guid orgId, Guid actorUserId, SaveDrawingInput input)
    {
        var drawingNo = RequireDrawingNo(input.DrawingNo);
        var note = Optional(input.Note);
        var attachments = NormalizeAttachments(input.Attachments);
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("命令不能为空。");
        var action = input.Id.HasValue ? DrawingActions.Update : DrawingActions.Create;
        var hash = Hash(action, input.MaterialId, drawingNo, note, attachments);
        return InTransactionAsync(() => SaveInTransactionAsync(orgId, actorUserId, input, drawingNo, note, attachments, hash));
    }

    public Task<DrawingCommandResult> ReviseAsync(Guid orgId, Guid actorUserId, Guid id, ReviseDrawingInput input)
    {
        var note = Optional(input.Note);
        var attachments = NormalizeAttachments(input.Attachments);
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("命令不能为空。");
        if (input.ExpectedRevision < 1) throw new UserFriendlyException("图纸已被修改，请刷新后重试。");
        return InTransactionAsync(() => ReviseInTransactionAsync(orgId, actorUserId, id, input, note, attachments));
    }

    private async Task<DrawingCommandResult> SaveInTransactionAsync(
        Guid orgId, Guid actorUserId, SaveDrawingInput input, string drawingNo, string? note,
        List<DrawingAttachmentInput> attachments, string hash)
    {
        var replay = await FindCommandAsync(orgId, input.CommandId);
        if (replay != null)
        {
            if (replay.ContentHash != hash) throw new UserFriendlyException("同一命令不能用于不同内容。");
            return Result(replay, true);
        }

        await RequireEmployeeAsync(orgId, actorUserId);
        var files = await LoadFilesAsync(actorUserId, attachments);
        if (!input.Id.HasValue)
        {
            if (input.ExpectedRevision != 0) throw new UserFriendlyException("图纸已被修改，请刷新后重试。");
            if (input.MaterialId == Guid.Empty) throw new UserFriendlyException("物料不存在。");
            var material = await db.Queryable<ErpMaterial>().Where(x => x.Id == input.MaterialId && x.OrgId == orgId).FirstAsync();
            if (material == null) throw new UserFriendlyException("物料不存在。");
            if (await db.Queryable<DrawingSheet>().AnyAsync(x => x.OrgId == orgId && x.MaterialId == material.Id && x.DrawingNo == drawingNo))
                throw new UserFriendlyException("该物料已存在此图号。");

            var now = DateTime.UtcNow;
            var sheet = new DrawingSheet(IdGenerator.New())
            {
                OrgId = orgId,
                MaterialId = material.Id,
                DrawingNo = drawingNo,
                MaterialCode = material.Code,
                MaterialName = material.Name,
                Specification = material.Specification,
                Revision = 1,
                CreatedBy = actorUserId,
                CreatedAt = now,
                UpdatedAt = now
            };
            var revision = new DrawingRevision(IdGenerator.New())
            {
                OrgId = orgId,
                SheetId = sheet.Id,
                RevisionNo = 1,
                Status = DrawingStatuses.Draft,
                Note = note,
                CreatedBy = actorUserId,
                CreatedAt = now
            };
            await db.Insertable(sheet).ExecuteCommandAsync();
            await db.Insertable(revision).ExecuteCommandAsync();
            await InsertAttachmentsAsync(orgId, revision.Id, attachments, files);
            await InsertCommandAsync(orgId, actorUserId, input.CommandId, sheet.Id, DrawingActions.Create, 1, 1, hash, now);
            return new DrawingCommandResult { Id = sheet.Id, Revision = 1, RevisionNo = 1, Status = DrawingStatuses.Draft };
        }

        var current = await db.Queryable<DrawingSheet>().Where(x => x.OrgId == orgId && x.Id == input.Id.Value).FirstAsync();
        if (current == null) throw new UserFriendlyException("图纸不存在。");
        if (current.MaterialId != input.MaterialId) throw new UserFriendlyException("物料不能修改。");
        if (current.DrawingNo != drawingNo) throw new UserFriendlyException("图号不能修改。");
        var draft = await CurrentDraftAsync(orgId, current.Id);
        var nowUpdate = DateTime.UtcNow;
        var updated = await db.Updateable<DrawingSheet>()
            .SetColumns(x => x.Revision == input.ExpectedRevision + 1)
            .SetColumns(x => x.UpdatedBy == actorUserId)
            .SetColumns(x => x.UpdatedAt == nowUpdate)
            .Where(x => x.Id == current.Id && x.OrgId == orgId && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (updated == 0) throw new UserFriendlyException("图纸已被修改，请刷新后重试。");
        var noteUpdate = db.Updateable<DrawingRevision>()
            .Where(x => x.Id == draft.Id && x.Status == DrawingStatuses.Draft);
        if (note == null)
            await noteUpdate.SetColumns(x => x.Note == null).ExecuteCommandAsync();
        else
            await noteUpdate.SetColumns(x => x.Note == note).ExecuteCommandAsync();
        await db.Deleteable<DrawingAttachment>().Where(x => x.RevisionId == draft.Id).ExecuteCommandAsync();
        await InsertAttachmentsAsync(orgId, draft.Id, attachments, files);
        await InsertCommandAsync(orgId, actorUserId, input.CommandId, current.Id, DrawingActions.Update, input.ExpectedRevision + 1, draft.RevisionNo, hash, nowUpdate);
        return new DrawingCommandResult
        {
            Id = current.Id,
            Revision = input.ExpectedRevision + 1,
            RevisionNo = draft.RevisionNo,
            Status = DrawingStatuses.Draft
        };
    }

    private async Task<DrawingCommandResult> ReviseInTransactionAsync(
        Guid orgId, Guid actorUserId, Guid id, ReviseDrawingInput input, string? note, List<DrawingAttachmentInput> attachments)
    {
        var sheet = await db.Queryable<DrawingSheet>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (sheet == null) throw new UserFriendlyException("图纸不存在。");
        var hash = Hash(DrawingActions.Revise, sheet.MaterialId, sheet.DrawingNo, note, attachments);
        var replay = await FindCommandAsync(orgId, input.CommandId);
        if (replay != null)
        {
            if (replay.ContentHash != hash || replay.SheetId != id) throw new UserFriendlyException("同一命令不能用于不同内容。");
            return Result(replay, true);
        }

        await RequireEmployeeAsync(orgId, actorUserId);
        var files = await LoadFilesAsync(actorUserId, attachments);
        var draft = await CurrentDraftAsync(orgId, sheet.Id);
        var now = DateTime.UtcNow;
        var bumped = await db.Updateable<DrawingSheet>()
            .SetColumns(x => x.Revision == input.ExpectedRevision + 1)
            .SetColumns(x => x.UpdatedBy == actorUserId)
            .SetColumns(x => x.UpdatedAt == now)
            .Where(x => x.Id == sheet.Id && x.OrgId == orgId && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (bumped == 0) throw new UserFriendlyException("图纸已被修改，请刷新后重试。");
        var archived = await db.Updateable<DrawingRevision>()
            .SetColumns(x => x.Status == DrawingStatuses.History)
            .Where(x => x.Id == draft.Id && x.Status == DrawingStatuses.Draft)
            .ExecuteCommandAsync();
        if (archived == 0) throw new UserFriendlyException("图纸已被修改，请刷新后重试。");

        var nextNo = draft.RevisionNo + 1;
        var revision = new DrawingRevision(IdGenerator.New())
        {
            OrgId = orgId,
            SheetId = sheet.Id,
            RevisionNo = nextNo,
            Status = DrawingStatuses.Draft,
            Note = note,
            CreatedBy = actorUserId,
            CreatedAt = now
        };
        await db.Insertable(revision).ExecuteCommandAsync();
        await InsertAttachmentsAsync(orgId, revision.Id, attachments, files);
        await InsertCommandAsync(orgId, actorUserId, input.CommandId, sheet.Id, DrawingActions.Revise, input.ExpectedRevision + 1, nextNo, hash, now);
        return new DrawingCommandResult
        {
            Id = sheet.Id,
            Revision = input.ExpectedRevision + 1,
            RevisionNo = nextNo,
            Status = DrawingStatuses.Draft
        };
    }

    private async Task<List<DrawingSheetDto>> MapSheetsAsync(Guid orgId, List<DrawingSheet> rows)
    {
        if (rows.Count == 0) return [];
        var sheetIds = rows.Select(x => x.Id).ToList();
        var drafts = await db.Queryable<DrawingRevision>()
            .Where(x => x.OrgId == orgId && sheetIds.Contains(x.SheetId) && x.Status == DrawingStatuses.Draft)
            .ToListAsync();
        var draftIds = drafts.Select(x => x.Id).ToList();
        var attachments = draftIds.Count == 0
            ? []
            : await db.Queryable<DrawingAttachment>().Where(x => draftIds.Contains(x.RevisionId)).ToListAsync();
        var names = await LoadNamesAsync(orgId, drafts.Select(x => x.CreatedBy).Distinct().ToList());
        var draftBySheet = drafts.ToDictionary(x => x.SheetId);
        return rows.Select(sheet =>
        {
            draftBySheet.TryGetValue(sheet.Id, out var draft);
            var count = draft == null ? 0 : attachments.Count(x => x.RevisionId == draft.Id);
            return new DrawingSheetDto
            {
                Id = sheet.Id,
                MaterialId = sheet.MaterialId,
                DrawingNo = sheet.DrawingNo,
                MaterialCode = sheet.MaterialCode,
                MaterialName = sheet.MaterialName,
                Specification = sheet.Specification,
                Revision = sheet.Revision,
                RevisionNo = draft?.RevisionNo ?? 0,
                Status = draft == null ? DrawingStatuses.History : DrawingStatuses.Draft,
                AttachmentCount = count,
                Note = draft?.Note,
                CreatedBy = draft?.CreatedBy ?? sheet.CreatedBy,
                CreatedByName = draft == null ? null : names.GetValueOrDefault(draft.CreatedBy),
                CreatedAt = draft?.CreatedAt ?? sheet.CreatedAt,
                UpdatedAt = sheet.UpdatedAt
            };
        }).ToList();
    }

    private async Task<DrawingRevision> CurrentDraftAsync(Guid orgId, Guid sheetId)
    {
        var draft = await db.Queryable<DrawingRevision>()
            .Where(x => x.OrgId == orgId && x.SheetId == sheetId && x.Status == DrawingStatuses.Draft)
            .FirstAsync();
        if (draft == null) throw new UserFriendlyException("历史版次不能修改。");
        return draft;
    }

    private async Task<Dictionary<Guid, FileStorage>> LoadFilesAsync(Guid actorUserId, List<DrawingAttachmentInput> attachments)
    {
        if (attachments.Count == 0) return [];
        var ids = attachments.Select(x => x.FileId).ToList();
        var files = await db.Queryable<FileStorage>().Where(x => ids.Contains(x.Id)).ToListAsync();
        if (files.Count != ids.Count || files.Any(x => x.CreatedBy != actorUserId && !x.IsPublic))
            throw new UserFriendlyException("附件不存在或你没有使用权限。");
        return files.ToDictionary(x => x.Id);
    }

    private async Task InsertAttachmentsAsync(Guid orgId, Guid revisionId, List<DrawingAttachmentInput> attachments, Dictionary<Guid, FileStorage> files)
    {
        if (attachments.Count == 0) return;
        var rows = attachments.Select(input =>
        {
            var file = files[input.FileId];
            return new DrawingAttachment(IdGenerator.New())
            {
                OrgId = orgId,
                RevisionId = revisionId,
                FileId = file.Id,
                FileName = file.OriginalName,
                FileSize = file.FileSize,
                SortOrder = input.SortOrder
            };
        }).ToList();
        await db.Insertable(rows).ExecuteCommandAsync();
    }

    private Task InsertCommandAsync(Guid orgId, Guid actorUserId, Guid commandId, Guid sheetId, string action, int sheetRevision, int revisionNo, string hash, DateTime createdAt) =>
        db.Insertable(new DrawingCommand(IdGenerator.New())
        {
            OrgId = orgId,
            CommandId = commandId,
            SheetId = sheetId,
            Action = action,
            SheetRevision = sheetRevision,
            RevisionNo = revisionNo,
            ContentHash = hash,
            CreatedBy = actorUserId,
            CreatedAt = createdAt
        }).ExecuteCommandAsync();

    private async Task<DrawingCommand?> FindCommandAsync(Guid orgId, Guid commandId) =>
        await db.Queryable<DrawingCommand>().Where(x => x.OrgId == orgId && x.CommandId == commandId).FirstAsync();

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

    private static List<DrawingAttachmentInput> NormalizeAttachments(List<DrawingAttachmentInput>? attachments)
    {
        var rows = attachments ?? [];
        if (rows.Count > MaxAttachments) throw new UserFriendlyException("附件不能超过20个。");
        if (rows.Any(x => x.FileId == Guid.Empty)) throw new UserFriendlyException("附件不存在或你没有使用权限。");
        if (rows.Select(x => x.FileId).Distinct().Count() != rows.Count) throw new UserFriendlyException("附件不能重复。");
        if (rows.Any(x => x.SortOrder < 0) || rows.Select(x => x.SortOrder).Distinct().Count() != rows.Count)
            throw new UserFriendlyException("附件排序不正确。");
        return rows.OrderBy(x => x.SortOrder).ToList();
    }

    private static string RequireDrawingNo(string? drawingNo)
    {
        var value = drawingNo?.Trim() ?? string.Empty;
        if (value.Length == 0) throw new UserFriendlyException("图号不能为空。");
        if (value.Length > 50) throw new UserFriendlyException("图号过长。");
        return value;
    }

    private static string? Optional(string? value)
    {
        var text = value?.Trim();
        if (string.IsNullOrEmpty(text)) return null;
        if (text.Length > 500) throw new UserFriendlyException("备注过长。");
        return text;
    }

    private static string? NormalizeListStatus(string? status)
    {
        if (string.IsNullOrWhiteSpace(status)) return null;
        if (status.Trim() != DrawingStatuses.Draft) throw new UserFriendlyException("状态不正确。");
        return DrawingStatuses.Draft;
    }

    private static string Hash(string action, Guid materialId, string drawingNo, string? note, List<DrawingAttachmentInput> attachments)
    {
        var body = string.Join('\n', new[]
        {
            action,
            materialId.ToString("N"),
            drawingNo,
            note ?? string.Empty,
            string.Join(",", attachments.Select(x => x.FileId.ToString("N") + ":" + x.SortOrder))
        });
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(body))).ToLowerInvariant();
    }

    private static DrawingAttachmentDto ToAttachmentDto(DrawingAttachment row) => new()
    {
        FileId = row.FileId,
        FileName = row.FileName,
        FileSize = row.FileSize,
        SortOrder = row.SortOrder
    };

    private static DrawingCommandResult Result(DrawingCommand command, bool replayed) => new()
    {
        Id = command.SheetId,
        Revision = command.SheetRevision,
        RevisionNo = command.RevisionNo,
        Status = DrawingStatuses.Draft,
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
