using System.Security.Cryptography;
using System.Text;
using Hui.Core.CloudDisk;
using Hui.Core.CloudDisk.Entities;
using Hui.Core.Document.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Document;

public sealed class DocumentDownloadService(ISqlSugarClient db, IUnitOfWork unitOfWork) : IDocumentDownloadService, ITransientDependency
{
    private static readonly TimeSpan TicketLifetime = TimeSpan.FromMinutes(5);
    private const int EventWindow = 20;

    public async Task<DocumentDownloadCommandResult> CreateAsync(Guid userId, CreateDocumentDownloadInput input)
    {
        var sourceType = input.SourceType?.Trim() ?? string.Empty;
        if (!string.Equals(sourceType, DocumentDownloadSources.CloudDisk, StringComparison.Ordinal))
            throw Error("暂不支持这个来源。", DocumentDownloadErrorCodes.SourceUnsupported, false);

        var entry = await RequireFileAsync(userId, input.SourceId);
        var name = ResolveName(input.DisplayName, entry.Name);
        var size = entry.FileSize is > 0 ? entry.FileSize.Value : 0;
        var hash = string.IsNullOrWhiteSpace(entry.FileHash) ? null : entry.FileHash.Trim();
        var etag = hash ?? entry.Id.ToString("N");
        var contentType = string.IsNullOrWhiteSpace(entry.ContentType) ? "application/octet-stream" : entry.ContentType.Trim();

        return await InTransactionAsync(async () =>
        {
            var existing = await db.Queryable<DocumentDownloadTask>()
                .Where(x => x.OwnerUserId == userId
                    && x.BusinessSystem == DocumentDownloadSources.CloudDisk
                    && x.BusinessId == entry.Id
                    && x.Status == DocumentDownloadStatuses.Ready)
                .FirstAsync();
            if (existing != null)
                return new DocumentDownloadCommandResult { Task = ToDto(existing), Replayed = true };

            var now = DateTime.UtcNow;
            var task = new DocumentDownloadTask(IdGenerator.New())
            {
                OwnerUserId = userId,
                OrgId = null,
                BusinessSystem = DocumentDownloadSources.CloudDisk,
                BusinessId = entry.Id,
                Mode = DocumentDownloadModes.Single,
                Name = name,
                Status = DocumentDownloadStatuses.Ready,
                ItemCount = 1,
                TotalSize = size,
                PreparedSize = size,
                ExpiresAt = null,
                ReadyAt = now,
                CreatedAt = now
            };
            var item = new DocumentDownloadItem(IdGenerator.New())
            {
                TaskId = task.Id,
                LineNo = 1,
                SourceType = DocumentDownloadSources.CloudDisk,
                SourceId = entry.Id,
                DisplayName = name,
                Size = size,
                ContentHash = hash,
                Status = DocumentDownloadStatuses.Ready
            };
            var artifact = new DocumentDownloadArtifact(IdGenerator.New())
            {
                TaskId = task.Id,
                ItemId = item.Id,
                ArtifactType = DocumentDownloadArtifactTypes.Source,
                StorageFileId = null,
                FileName = name,
                ContentType = contentType,
                Size = size,
                Etag = etag,
                ExpiresAt = null,
                CreatedAt = now
            };
            await db.Insertable(task).ExecuteCommandAsync();
            await db.Insertable(item).ExecuteCommandAsync();
            await db.Insertable(artifact).ExecuteCommandAsync();
            await db.Insertable(new List<DocumentDownloadEvent>
            {
                new(IdGenerator.New()) { TaskId = task.Id, EventType = DocumentDownloadEvents.Created, CreatedAt = now },
                new(IdGenerator.New()) { TaskId = task.Id, EventType = DocumentDownloadEvents.Ready, CreatedAt = now }
            }).ExecuteCommandAsync();
            return new DocumentDownloadCommandResult { Task = ToDto(task), Replayed = false };
        });
    }

    public async Task<PageResult<DocumentDownloadTaskDto>> GetListAsync(Guid userId, DocumentDownloadQuery input)
    {
        var pageIndex = input.PageIndex < 1 ? 1 : input.PageIndex;
        var pageSize = input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000);
        var status = NormalizeStatus(input.Status);
        RefAsync<int> total = 0;
        var rows = await db.Queryable<DocumentDownloadTask>()
            .Where(x => x.OwnerUserId == userId)
            .WhereIF(status != null, x => x.Status == status)
            .OrderByDescending(x => x.CreatedAt)
            .OrderByDescending(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        return new(rows.Select(ToDto).ToList(), total.Value, pageIndex, pageSize);
    }

    public async Task<DocumentDownloadTaskDetailDto?> GetAsync(Guid userId, Guid id)
    {
        var task = await FindOwnedAsync(userId, id);
        if (task == null) return null;
        var items = await db.Queryable<DocumentDownloadItem>()
            .Where(x => x.TaskId == task.Id)
            .OrderBy(x => x.LineNo)
            .ToListAsync();
        var events = await db.Queryable<DocumentDownloadEvent>()
            .Where(x => x.TaskId == task.Id)
            .OrderByDescending(x => x.CreatedAt)
            .OrderByDescending(x => x.Id)
            .Take(EventWindow)
            .ToListAsync();
        events.Reverse();
        return new DocumentDownloadTaskDetailDto
        {
            Id = task.Id,
            Name = task.Name,
            Mode = task.Mode,
            Status = task.Status,
            ItemCount = task.ItemCount,
            TotalSize = task.TotalSize,
            PreparedSize = task.PreparedSize,
            ErrorCode = task.ErrorCode,
            ErrorMessage = task.ErrorMessage,
            Retryable = task.Retryable,
            ExpiresAt = task.ExpiresAt,
            CreatedAt = task.CreatedAt,
            Items = items.Select(x => new DocumentDownloadItemDto
            {
                DisplayName = x.DisplayName,
                Size = x.Size,
                Status = x.Status,
                ErrorCode = x.ErrorCode,
                ErrorMessage = x.ErrorMessage,
                Retryable = x.Retryable
            }).ToList(),
            Events = events.Select(x => new DocumentDownloadEventDto
            {
                EventType = x.EventType,
                Message = x.Message,
                CreatedAt = x.CreatedAt
            }).ToList()
        };
    }

    public async Task<DocumentDownloadCommandResult> CancelAsync(Guid userId, Guid id)
    {
        var task = await FindOwnedAsync(userId, id);
        if (task == null) throw Error("任务不存在。", DocumentDownloadErrorCodes.TaskNotFound, false);
        if (task.Status == DocumentDownloadStatuses.Cancelled)
            return new DocumentDownloadCommandResult { Task = ToDto(task), Replayed = true };
        if (task.Status is not (DocumentDownloadStatuses.Ready or DocumentDownloadStatuses.Failed))
            throw Error("这个任务不能取消。", DocumentDownloadErrorCodes.CancelNotAllowed, false);

        return await InTransactionAsync(async () =>
        {
            var now = DateTime.UtcNow;
            var rows = await db.Updateable<DocumentDownloadTask>()
                .SetColumns(x => x.Status == DocumentDownloadStatuses.Cancelled)
                .SetColumns(x => x.UpdatedAt == now)
                .Where(x => x.Id == id && x.OwnerUserId == userId
                    && (x.Status == DocumentDownloadStatuses.Ready || x.Status == DocumentDownloadStatuses.Failed))
                .ExecuteCommandAsync();
            if (rows == 0)
            {
                var current = await FindOwnedAsync(userId, id);
                if (current == null) throw Error("任务不存在。", DocumentDownloadErrorCodes.TaskNotFound, false);
                if (current.Status == DocumentDownloadStatuses.Cancelled)
                    return new DocumentDownloadCommandResult { Task = ToDto(current), Replayed = true };
                throw Error("这个任务不能取消。", DocumentDownloadErrorCodes.CancelNotAllowed, false);
            }

            await db.Updateable<DocumentDownloadItem>()
                .SetColumns(x => x.Status == DocumentDownloadStatuses.Cancelled)
                .Where(x => x.TaskId == id)
                .ExecuteCommandAsync();
            await AddEventAsync(id, null, DocumentDownloadEvents.Cancelled, null, now);
            task.Status = DocumentDownloadStatuses.Cancelled;
            task.UpdatedAt = now;
            return new DocumentDownloadCommandResult { Task = ToDto(task), Replayed = false };
        });
    }

    public async Task<DocumentDownloadCommandResult> RetryAsync(Guid userId, Guid id)
    {
        var task = await FindOwnedAsync(userId, id);
        if (task == null) throw Error("任务不存在。", DocumentDownloadErrorCodes.TaskNotFound, false);
        if (task.Status != DocumentDownloadStatuses.Failed || !task.Retryable)
            throw Error("这个任务不能重试。", DocumentDownloadErrorCodes.RetryNotAllowed, false);

        DiskEntry entry;
        try
        {
            entry = await RequireFileAsync(userId, task.BusinessId);
        }
        catch (DocumentDownloadException ex)
        {
            await InTransactionAsync(async () =>
            {
                var now = DateTime.UtcNow;
                await db.Updateable<DocumentDownloadTask>()
                    .SetColumns(x => x.ErrorCode == ex.ErrorCode)
                    .SetColumns(x => x.ErrorMessage == ex.Message)
                    .SetColumns(x => x.Retryable == false)
                    .SetColumns(x => x.UpdatedAt == now)
                    .Where(x => x.Id == id && x.OwnerUserId == userId && x.Status == DocumentDownloadStatuses.Failed)
                    .ExecuteCommandAsync();
                await db.Updateable<DocumentDownloadItem>()
                    .SetColumns(x => x.ErrorCode == ex.ErrorCode)
                    .SetColumns(x => x.ErrorMessage == ex.Message)
                    .SetColumns(x => x.Retryable == false)
                    .Where(x => x.TaskId == id)
                    .ExecuteCommandAsync();
                await AddEventAsync(id, null, DocumentDownloadEvents.Failed, ex.Message, now);
                return 0;
            });
            var failed = await FindOwnedAsync(userId, id) ?? task;
            return new DocumentDownloadCommandResult { Task = ToDto(failed), Replayed = false };
        }

        var name = entry.Name.Trim();
        if (name.Length == 0) name = task.Name;
        if (name.Length > 300) name = task.Name;
        var size = entry.FileSize is > 0 ? entry.FileSize.Value : 0;
        var hash = string.IsNullOrWhiteSpace(entry.FileHash) ? null : entry.FileHash.Trim();
        var etag = hash ?? entry.Id.ToString("N");
        var contentType = string.IsNullOrWhiteSpace(entry.ContentType) ? "application/octet-stream" : entry.ContentType.Trim();

        return await InTransactionAsync(async () =>
        {
            var now = DateTime.UtcNow;
            var rows = await db.Updateable<DocumentDownloadTask>()
                .SetColumns(x => x.Status == DocumentDownloadStatuses.Ready)
                .SetColumns(x => x.Name == name)
                .SetColumns(x => x.TotalSize == size)
                .SetColumns(x => x.PreparedSize == size)
                .SetColumns(x => x.ErrorCode == null)
                .SetColumns(x => x.ErrorMessage == null)
                .SetColumns(x => x.Retryable == false)
                .SetColumns(x => x.ReadyAt == now)
                .SetColumns(x => x.UpdatedAt == now)
                .Where(x => x.Id == id && x.OwnerUserId == userId && x.Status == DocumentDownloadStatuses.Failed && x.Retryable)
                .ExecuteCommandAsync();
            if (rows == 0)
            {
                var current = await FindOwnedAsync(userId, id);
                if (current == null) throw Error("任务不存在。", DocumentDownloadErrorCodes.TaskNotFound, false);
                if (current.Status == DocumentDownloadStatuses.Ready)
                    return new DocumentDownloadCommandResult { Task = ToDto(current), Replayed = true };
                throw Error("这个任务不能重试。", DocumentDownloadErrorCodes.RetryNotAllowed, false);
            }

            await db.Updateable<DocumentDownloadItem>()
                .SetColumns(x => x.Status == DocumentDownloadStatuses.Ready)
                .SetColumns(x => x.DisplayName == name)
                .SetColumns(x => x.Size == size)
                .SetColumns(x => x.ContentHash == hash)
                .SetColumns(x => x.ErrorCode == null)
                .SetColumns(x => x.ErrorMessage == null)
                .SetColumns(x => x.Retryable == false)
                .Where(x => x.TaskId == id)
                .ExecuteCommandAsync();
            await db.Updateable<DocumentDownloadArtifact>()
                .SetColumns(x => x.FileName == name)
                .SetColumns(x => x.ContentType == contentType)
                .SetColumns(x => x.Size == size)
                .SetColumns(x => x.Etag == etag)
                .Where(x => x.TaskId == id)
                .ExecuteCommandAsync();
            await AddEventAsync(id, null, DocumentDownloadEvents.Ready, null, now);
            task.Status = DocumentDownloadStatuses.Ready;
            task.Name = name;
            task.TotalSize = size;
            task.PreparedSize = size;
            task.ErrorCode = null;
            task.ErrorMessage = null;
            task.Retryable = false;
            task.ReadyAt = now;
            task.UpdatedAt = now;
            return new DocumentDownloadCommandResult { Task = ToDto(task), Replayed = false };
        });
    }

    public async Task<DocumentDownloadTicketDto> IssueTicketAsync(Guid userId, Guid id)
    {
        var task = await RequireReadyTaskAsync(userId, id);
        var artifact = await db.Queryable<DocumentDownloadArtifact>().Where(x => x.TaskId == task.Id).FirstAsync();
        if (artifact == null) throw Error("任务不存在。", DocumentDownloadErrorCodes.TaskNotFound, false);

        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        var hash = HashToken(token);
        var now = DateTime.UtcNow;
        var expires = now.Add(TicketLifetime);
        await InTransactionAsync(async () =>
        {
            await db.Updateable<DocumentDownloadTicket>()
                .SetColumns(x => x.RevokedAt == now)
                .Where(x => x.TaskId == task.Id && x.RevokedAt == null)
                .ExecuteCommandAsync();
            await db.Insertable(new DocumentDownloadTicket(IdGenerator.New())
            {
                TaskId = task.Id,
                ArtifactId = artifact.Id,
                UserId = userId,
                SubjectType = "user",
                SubjectId = userId,
                TokenHash = hash,
                ExpiresAt = expires,
                CreatedAt = now
            }).ExecuteCommandAsync();
            return 0;
        });
        return new DocumentDownloadTicketDto { Ticket = token, ExpiresAt = expires };
    }

    public async Task<DocumentDownloadContentGrant> AuthorizeContentAsync(Guid userId, Guid id, string? ticket)
    {
        if (string.IsNullOrWhiteSpace(ticket))
            throw Error("下载凭证无效。", DocumentDownloadErrorCodes.TicketInvalid, true);
        var row = await db.Queryable<DocumentDownloadTicket>().Where(x => x.TokenHash == HashToken(ticket.Trim())).FirstAsync();
        if (row == null || row.TaskId != id || row.UserId != userId || row.RevokedAt != null)
            throw Error("下载凭证无效。", DocumentDownloadErrorCodes.TicketInvalid, true);
        if (row.ExpiresAt <= DateTime.UtcNow)
            throw Error("下载凭证已过期，请重新获取。", DocumentDownloadErrorCodes.TicketExpired, true);

        var task = await RequireReadyTaskAsync(userId, id);
        return new DocumentDownloadContentGrant { SourceId = task.BusinessId, TicketId = row.Id };
    }

    public async Task MarkDownloadStartedAsync(Guid userId, Guid id, Guid ticketId)
    {
        var task = await FindOwnedAsync(userId, id);
        if (task == null || task.Status != DocumentDownloadStatuses.Ready) return;
        var exists = await db.Queryable<DocumentDownloadEvent>().AnyAsync(x =>
            x.TaskId == id && x.TicketId == ticketId && x.EventType == DocumentDownloadEvents.DownloadStarted);
        if (exists) return;
        await AddEventAsync(id, ticketId, DocumentDownloadEvents.DownloadStarted, null, DateTime.UtcNow);
    }

    public Task FailReadAsync(Guid userId, Guid id, string errorCode, string message, bool retryable) =>
        MarkFailedAsync(id, userId, errorCode, message, retryable);

    private async Task<DocumentDownloadTask> RequireReadyTaskAsync(Guid userId, Guid id)
    {
        var task = await FindOwnedAsync(userId, id);
        if (task == null) throw Error("任务不存在。", DocumentDownloadErrorCodes.TaskNotFound, false);
        if (task.Status == DocumentDownloadStatuses.Failed)
            throw Error(task.ErrorMessage ?? "这个任务不能下载。", task.ErrorCode ?? DocumentDownloadErrorCodes.StatusInvalid, task.Retryable);
        if (task.Status != DocumentDownloadStatuses.Ready)
            throw Error("状态不正确。", DocumentDownloadErrorCodes.StatusInvalid, false);

        try
        {
            await RequireFileAsync(userId, task.BusinessId);
        }
        catch (DocumentDownloadException ex)
        {
            await MarkFailedAsync(id, userId, ex.ErrorCode, ex.Message, false);
            throw;
        }

        return task;
    }

    private async Task MarkFailedAsync(Guid id, Guid userId, string errorCode, string message, bool retryable)
    {
        await InTransactionAsync(async () =>
        {
            var now = DateTime.UtcNow;
            var rows = await db.Updateable<DocumentDownloadTask>()
                .SetColumns(x => x.Status == DocumentDownloadStatuses.Failed)
                .SetColumns(x => x.ErrorCode == errorCode)
                .SetColumns(x => x.ErrorMessage == message)
                .SetColumns(x => x.Retryable == retryable)
                .SetColumns(x => x.UpdatedAt == now)
                .Where(x => x.Id == id && x.OwnerUserId == userId && x.Status == DocumentDownloadStatuses.Ready)
                .ExecuteCommandAsync();
            if (rows == 0) return 0;
            await db.Updateable<DocumentDownloadItem>()
                .SetColumns(x => x.Status == DocumentDownloadStatuses.Failed)
                .SetColumns(x => x.ErrorCode == errorCode)
                .SetColumns(x => x.ErrorMessage == message)
                .SetColumns(x => x.Retryable == retryable)
                .Where(x => x.TaskId == id)
                .ExecuteCommandAsync();
            await AddEventAsync(id, null, DocumentDownloadEvents.Failed, message, now);
            return rows;
        });
    }

    private async Task<DiskEntry> RequireFileAsync(Guid userId, Guid sourceId)
    {
        if (sourceId == Guid.Empty)
            throw Error("请选择要下载的文件。", DocumentDownloadErrorCodes.SourceForbidden, false);
        var entry = await db.Queryable<DiskEntry>().Where(x => x.Id == sourceId).FirstAsync();
        if (entry == null || entry.UserId != userId || entry.DeletedAt != null)
            throw Error("文件不存在或你没有使用权限。", DocumentDownloadErrorCodes.SourceForbidden, false);
        if (entry.EntryType != DiskEntryTypes.File)
            throw Error("只能为单个文件建立下载任务。", DocumentDownloadErrorCodes.SourceNotFile, false);
        if (string.IsNullOrWhiteSpace(entry.FtpPath) || string.IsNullOrWhiteSpace(entry.StoredName))
            throw Error("文件不存在或你没有使用权限。", DocumentDownloadErrorCodes.SourceForbidden, false);
        return entry;
    }

    private static string ResolveName(string? displayName, string entryName)
    {
        var name = string.IsNullOrWhiteSpace(displayName) ? entryName.Trim() : displayName.Trim();
        if (name.Length == 0)
            throw Error("请选择要下载的文件。", DocumentDownloadErrorCodes.SourceForbidden, false);
        if (name.Length > 300)
            throw Error("名称过长，请缩短后再试。", DocumentDownloadErrorCodes.NameInvalid, false);
        return name;
    }

    private static string? NormalizeStatus(string? status)
    {
        if (string.IsNullOrWhiteSpace(status)) return null;
        var value = status.Trim();
        if (!DocumentDownloadStatuses.IsKnown(value))
            throw Error("状态不正确。", DocumentDownloadErrorCodes.StatusInvalid, false);
        return value;
    }

    private async Task<DocumentDownloadTask?> FindOwnedAsync(Guid userId, Guid id) =>
        await db.Queryable<DocumentDownloadTask>().Where(x => x.Id == id && x.OwnerUserId == userId).FirstAsync();

    private Task AddEventAsync(Guid taskId, Guid? ticketId, string eventType, string? message, DateTime createdAt) =>
        db.Insertable(new DocumentDownloadEvent(IdGenerator.New())
        {
            TaskId = taskId,
            TicketId = ticketId,
            EventType = eventType,
            Message = message,
            CreatedAt = createdAt
        }).ExecuteCommandAsync();

    private static DocumentDownloadTaskDto ToDto(DocumentDownloadTask task) => new()
    {
        Id = task.Id,
        Name = task.Name,
        Mode = task.Mode,
        Status = task.Status,
        ItemCount = task.ItemCount,
        TotalSize = task.TotalSize,
        PreparedSize = task.PreparedSize,
        ErrorCode = task.ErrorCode,
        ErrorMessage = task.ErrorMessage,
        Retryable = task.Retryable,
        ExpiresAt = task.ExpiresAt,
        CreatedAt = task.CreatedAt
    };

    private static string HashToken(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token))).ToLowerInvariant();

    private static DocumentDownloadException Error(string message, string code, bool retryable) =>
        new(message, code, retryable);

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
