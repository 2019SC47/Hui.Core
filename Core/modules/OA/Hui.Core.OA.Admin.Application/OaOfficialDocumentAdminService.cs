using System.Security.Cryptography;
using System.Text;
using Hui.Core.Identifiers;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.System.Notifications;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA.Admin;

public sealed class OaOfficialDocumentAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork,
    NotificationService notifications) : ITransientDependency
{
    public async Task<PageResult<OaOfficialDocumentAdminDto>> GetListAsync(Guid orgId, OaOfficialDocumentAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var direction = input.Direction?.Trim().ToUpperInvariant();
        var status = input.Status?.Trim().ToUpperInvariant();
        var archiveStatus = input.ArchiveStatus?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var items = await db.Queryable<OaOfficialDocument>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Title.Contains(keyword!) || x.DocumentNo!.Contains(keyword!))
            .WhereIF(!string.IsNullOrWhiteSpace(direction), x => x.Direction == direction)
            .WhereIF(!string.IsNullOrWhiteSpace(status), x => x.Status == status)
            .WhereIF(!string.IsNullOrWhiteSpace(archiveStatus), x => x.ArchiveStatus == archiveStatus)
            .OrderBy(x => x.UpdatedAt ?? x.CreatedAt, OrderByType.Desc)
            .Select(x => new OaOfficialDocumentAdminDto
            {
                Id = x.Id,
                Direction = x.Direction,
                Title = x.Title,
                DocumentNo = x.DocumentNo,
                CurrentRevisionId = x.CurrentRevisionId,
                IssuedRevisionId = x.IssuedRevisionId,
                Status = x.Status,
                ArchiveStatus = x.ArchiveStatus,
                Revision = x.Revision,
                IssuedAt = x.IssuedAt,
                ArchivedAt = x.ArchivedAt,
                CreatedAt = x.CreatedAt
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaOfficialDocumentAdminDto?> GetAsync(Guid orgId, Guid id)
    {
        var document = await db.Queryable<OaOfficialDocument>()
            .Where(x => x.OrgId == orgId && x.Id == id)
            .FirstAsync();
        if (document == null) return null;
        OaOfficialRevisionDto? current = null;
        if (document.CurrentRevisionId.HasValue)
        {
            current = await db.Queryable<OaOfficialRevision>()
                .Where(x => x.Id == document.CurrentRevisionId.Value && x.DocumentId == id)
                .Select(x => new OaOfficialRevisionDto
                {
                    Id = x.Id, DocumentId = x.DocumentId, VersionNo = x.VersionNo, Content = x.Content,
                    Checksum = x.Checksum, CreatedBy = x.CreatedBy, CreatedAt = x.CreatedAt
                }).FirstAsync();
        }
        return MapDocument(document, current);
    }

    public Task<List<OaOfficialRevisionDto>> GetRevisionsAsync(Guid orgId, Guid id) =>
        db.Queryable<OaOfficialRevision, OaOfficialDocument>((revision, document) =>
                new object[] { JoinType.Inner, revision.DocumentId == document.Id })
            .Where((revision, document) => document.Id == id && document.OrgId == orgId)
            .OrderBy((revision, document) => revision.VersionNo, OrderByType.Desc)
            .Select((revision, document) => new OaOfficialRevisionDto
            {
                Id = revision.Id, DocumentId = revision.DocumentId, VersionNo = revision.VersionNo,
                Content = revision.Content, Checksum = revision.Checksum,
                CreatedBy = revision.CreatedBy, CreatedAt = revision.CreatedAt
            }).ToListAsync();

    public async Task<Guid> CreateAsync(Guid orgId, Guid userId, CreateOaOfficialDocumentInput input)
    {
        var direction = input.Direction.Trim().ToUpperInvariant();
        if (direction is not ("INCOMING" or "OUTGOING")) throw new UserFriendlyException("公文方向只支持 INCOMING / OUTGOING。");
        var title = input.Title.Trim();
        if (string.IsNullOrWhiteSpace(title)) throw new UserFriendlyException("公文标题不能为空。");
        var id = IdGenerator.New();
        await db.Insertable(new OaOfficialDocument
        {
            Id = id, OrgId = orgId, Direction = direction, Title = title,
            CreatedBy = userId, CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<OaOfficialRevisionDto> CreateRevisionAsync(Guid orgId, Guid userId, Guid id, CreateOaOfficialRevisionInput input)
    {
        if (string.IsNullOrWhiteSpace(input.Content)) throw new UserFriendlyException("公文内容不能为空。");
        var document = await GetDocumentOrThrowAsync(orgId, id);
        if (document.Status != "DRAFT") throw new UserFriendlyException("已签发公文不能新增版次。");
        var versionId = IdGenerator.New();
        var now = DateTime.UtcNow;
        var checksum = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(input.Content))).ToLowerInvariant();

        await unitOfWork.BeginAsync();
        try
        {
            var latest = await db.Queryable<OaOfficialRevision>()
                .Where(x => x.DocumentId == id)
                .OrderBy(x => x.VersionNo, OrderByType.Desc)
                .FirstAsync();
            var versionNo = (latest?.VersionNo ?? 0) + 1;
            var changed = await db.Updateable<OaOfficialDocument>()
                .SetColumns(x => new OaOfficialDocument
                {
                    CurrentRevisionId = versionId,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.OrgId == orgId && x.Status == "DRAFT" && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("公文已被其他人修改，请刷新后重试。");
            var revision = new OaOfficialRevision
            {
                Id = versionId, DocumentId = id, VersionNo = versionNo, Content = input.Content,
                Checksum = checksum, CreatedBy = userId, CreatedAt = now
            };
            await db.Insertable(revision).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return MapRevision(revision);
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task IssueAsync(Guid orgId, Guid userId, Guid id, IssueOaOfficialDocumentInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("签发命令ID不能为空。");
        var documentNo = input.DocumentNo.Trim();
        if (string.IsNullOrWhiteSpace(documentNo)) throw new UserFriendlyException("公文号不能为空。");
        if (!await db.Queryable<OaOfficialRevision>().AnyAsync(x => x.Id == input.RevisionId && x.DocumentId == id))
            throw new UserFriendlyException("签发版次不存在。");
        if (await db.Queryable<OaOfficialDocument>().AnyAsync(x => x.OrgId == orgId && x.Id != id && x.DocumentNo == documentNo))
            throw new UserFriendlyException("公文号已存在。");
        var now = DateTime.UtcNow;
        var changed = await db.Updateable<OaOfficialDocument>()
            .SetColumns(x => new OaOfficialDocument
            {
                DocumentNo = documentNo,
                CurrentRevisionId = input.RevisionId,
                IssuedRevisionId = input.RevisionId,
                Status = "ISSUED",
                IssueCommandId = input.CommandId,
                IssuedBy = userId,
                IssuedAt = now,
                Revision = x.Revision + 1,
                UpdatedAt = now
            })
            .Where(x => x.Id == id && x.OrgId == orgId && x.Status == "DRAFT" && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (changed > 0) return;
        var current = await GetDocumentOrThrowAsync(orgId, id);
        if (current.Status == "ISSUED" && current.IssueCommandId == input.CommandId) return;
        throw new UserFriendlyException("公文版本冲突或当前状态不能签发。");
    }

    public async Task ArchiveAsync(Guid orgId, Guid userId, Guid id, ArchiveOaOfficialDocumentInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("归档命令ID不能为空。");
        var now = DateTime.UtcNow;
        var changed = await db.Updateable<OaOfficialDocument>()
            .SetColumns(x => new OaOfficialDocument
            {
                ArchiveStatus = "ARCHIVED",
                ArchiveCommandId = input.CommandId,
                ArchivedBy = userId,
                ArchivedAt = now,
                Revision = x.Revision + 1,
                UpdatedAt = now
            })
            .Where(x => x.Id == id && x.OrgId == orgId && x.Status == "ISSUED" && x.ArchiveStatus == "NONE" && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (changed > 0) return;
        var current = await GetDocumentOrThrowAsync(orgId, id);
        if (current.ArchiveStatus == "ARCHIVED" && current.ArchiveCommandId == input.CommandId) return;
        throw new UserFriendlyException("公文版本冲突或当前状态不能归档。");
    }

    public async Task<Guid> CreateCirculationAsync(Guid orgId, Guid userId, Guid id, CreateOaCirculationInput input)
    {
        var document = await GetDocumentOrThrowAsync(orgId, id);
        if (document.Status != "ISSUED" || document.ArchiveStatus != "NONE" || document.IssuedRevisionId != input.RevisionId)
            throw new UserFriendlyException("传阅只能使用已签发的冻结版次。");
        var recipientIds = input.RecipientUserIds.Where(x => x != Guid.Empty).Distinct().ToList();
        if (recipientIds.Count is 0 or > 500) throw new UserFriendlyException("传阅接收人不能为空且最多 500 人。");
        if (await db.Queryable<SEmployee>()
                .Where(x => x.OrgId == orgId && x.State == 1 && recipientIds.Contains(x.UserId)).CountAsync() != recipientIds.Count)
            throw new UserFriendlyException("传阅接收人必须是当前组织有效员工。");
        var now = DateTime.UtcNow;
        var circulationId = IdGenerator.New();
        var title = string.IsNullOrWhiteSpace(input.Title) ? document.Title : input.Title.Trim();
        var recipients = recipientIds.Select(userIdValue => new OaCirculationRecipient
        {
            Id = IdGenerator.New(), CirculationId = circulationId, UserId = userIdValue, ReceivedAt = now
        }).ToList();
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new OaCirculation
            {
                Id = circulationId, OrgId = orgId, DocumentId = id, RevisionId = input.RevisionId,
                Title = title, DueAt = input.DueAt, CreatedBy = userId, CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Insertable(recipients).ExecuteCommandAsync();
            await notifications.CreateManyAsync(recipientIds.Select(recipientId => new CreateNotificationInput
            {
                UserId = recipientId,
                ActorUserId = userId,
                Type = NotificationTypes.System,
                Title = "公文待签收",
                Content = title,
                BizType = NotificationBizTypes.OaCirculation,
                BizId = circulationId
            }).ToList());
            await unitOfWork.CommitAsync();
            return circulationId;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task<OaOfficialDocument> GetDocumentOrThrowAsync(Guid orgId, Guid id) =>
        await db.Queryable<OaOfficialDocument>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync()
        ?? throw new UserFriendlyException("公文不存在。");

    private static OaOfficialDocumentAdminDto MapDocument(OaOfficialDocument x, OaOfficialRevisionDto? current) => new()
    {
        Id = x.Id, Direction = x.Direction, Title = x.Title, DocumentNo = x.DocumentNo,
        CurrentRevisionId = x.CurrentRevisionId, IssuedRevisionId = x.IssuedRevisionId,
        Status = x.Status, ArchiveStatus = x.ArchiveStatus, Revision = x.Revision,
        IssuedAt = x.IssuedAt, ArchivedAt = x.ArchivedAt, CreatedAt = x.CreatedAt, CurrentRevision = current
    };

    private static OaOfficialRevisionDto MapRevision(OaOfficialRevision x) => new()
    {
        Id = x.Id, DocumentId = x.DocumentId, VersionNo = x.VersionNo, Content = x.Content,
        Checksum = x.Checksum, CreatedBy = x.CreatedBy, CreatedAt = x.CreatedAt
    };
}
