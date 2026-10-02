using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

public sealed class OaCirculationService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<OaCirculationDto>> GetListAsync(Guid orgId, Guid userId, OaCirculationQuery input)
    {
        var status = input.Status?.Trim().ToUpperInvariant();
        var query = db.Queryable<OaCirculationRecipient, OaCirculation, OaOfficialDocument, OaOfficialRevision>(
                (recipient, circulation, document, revision) => new object[]
                {
                    JoinType.Inner, recipient.CirculationId == circulation.Id,
                    JoinType.Inner, circulation.DocumentId == document.Id,
                    JoinType.Inner, circulation.RevisionId == revision.Id
                })
            .Where((recipient, circulation, document, revision) => recipient.UserId == userId && circulation.OrgId == orgId)
            .WhereIF(!string.IsNullOrWhiteSpace(status), (recipient, circulation, document, revision) => circulation.Status == status)
            .OrderBy((recipient, circulation, document, revision) => circulation.CreatedAt, OrderByType.Desc);
        RefAsync<int> total = 0;
        var items = await query.Select((recipient, circulation, document, revision) => new OaCirculationDto
            {
                Id = circulation.Id,
                DocumentId = circulation.DocumentId,
                RevisionId = circulation.RevisionId,
                Title = circulation.Title,
                DocumentNo = document.DocumentNo,
                Direction = document.Direction,
                Status = circulation.Status,
                DueAt = circulation.DueAt,
                ReceivedAt = recipient.ReceivedAt,
                ReadAt = recipient.ReadAt,
                AcknowledgedAt = recipient.AcknowledgedAt,
                Comment = recipient.Comment,
                Content = revision.Content,
                VersionNo = revision.VersionNo,
                CreatedAt = circulation.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaCirculationDto?> GetAsync(Guid orgId, Guid userId, Guid id) =>
        await db.Queryable<OaCirculationRecipient, OaCirculation, OaOfficialDocument, OaOfficialRevision>(
                (recipient, circulation, document, revision) => new object[]
                {
                    JoinType.Inner, recipient.CirculationId == circulation.Id,
                    JoinType.Inner, circulation.DocumentId == document.Id,
                    JoinType.Inner, circulation.RevisionId == revision.Id
                })
            .Where((recipient, circulation, document, revision) => recipient.UserId == userId && circulation.OrgId == orgId && circulation.Id == id)
            .Select((recipient, circulation, document, revision) => new OaCirculationDto
            {
                Id = circulation.Id, DocumentId = circulation.DocumentId, RevisionId = circulation.RevisionId,
                Title = circulation.Title, DocumentNo = document.DocumentNo, Direction = document.Direction,
                Status = circulation.Status, DueAt = circulation.DueAt, ReceivedAt = recipient.ReceivedAt,
                ReadAt = recipient.ReadAt, AcknowledgedAt = recipient.AcknowledgedAt, Comment = recipient.Comment,
                Content = revision.Content, VersionNo = revision.VersionNo, CreatedAt = circulation.CreatedAt
            }).FirstAsync();

    public async Task AcknowledgeAsync(Guid orgId, Guid userId, Guid id, AcknowledgeOaCirculationInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("签收命令ID不能为空。");
        var circulation = await db.Queryable<OaCirculation>()
            .Where(x => x.Id == id && x.OrgId == orgId)
            .FirstAsync() ?? throw new UserFriendlyException("传阅不存在。");
        if (circulation.RevisionId != input.RevisionId) throw new UserFriendlyException("签收版次与传阅冻结版次不一致。");
        var recipient = await db.Queryable<OaCirculationRecipient>()
            .Where(x => x.CirculationId == id && x.UserId == userId)
            .FirstAsync() ?? throw new UserFriendlyException("你不是该传阅接收人。");
        if (recipient.AcknowledgedAt.HasValue) return;

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            var changed = await db.Updateable<OaCirculationRecipient>()
                .SetColumns(x => new OaCirculationRecipient
                {
                    ReadAt = now,
                    AcknowledgedAt = now,
                    AckCommandId = input.CommandId,
                    Comment = string.IsNullOrWhiteSpace(input.Comment) ? null : input.Comment.Trim()
                })
                .Where(x => x.CirculationId == id && x.UserId == userId && x.AcknowledgedAt == null)
                .ExecuteCommandAsync();
            if (changed == 0)
            {
                await unitOfWork.CommitAsync();
                return;
            }
            var pending = await db.Queryable<OaCirculationRecipient>()
                .CountAsync(x => x.CirculationId == id && x.AcknowledgedAt == null);
            if (pending == 0)
            {
                await db.Updateable<OaCirculation>()
                    .SetColumns(x => new OaCirculation { Status = "CLOSED", Revision = x.Revision + 1, UpdatedAt = now })
                    .Where(x => x.Id == id && x.OrgId == orgId && x.Status == "OPEN")
                    .ExecuteCommandAsync();
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}
