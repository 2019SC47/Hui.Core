using System.Security.Cryptography;
using System.Text;
using Hui.Core.Identifiers;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

public sealed class OaKnowledgeService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    private const string TeamVisibility = "TEAM";
    private const string DraftStatus = "DRAFT";

    public async Task<PageResult<OaKnowledgeDocumentDto>> GetDocumentsAsync(
        Guid orgId,
        Guid userId,
        OaKnowledgeDocumentQuery input)
    {
        await EnsureOrgEmployeeAsync(orgId, userId);
        var projectIds = await GetProjectIdsAsync(orgId, userId);
        if (input.ProjectId.HasValue && !projectIds.Contains(input.ProjectId.Value))
            throw new UserFriendlyException("项目不存在或你不是项目成员。");

        var keyword = input.Keyword?.Trim();
        var status = input.Status?.Trim().ToUpperInvariant();
        var query = db.Queryable<OaKnowledgeDocument>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.ProjectId.HasValue, x => x.ProjectId == input.ProjectId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Title.Contains(keyword!))
            .WhereIF(!string.IsNullOrWhiteSpace(status), x => x.Status == status);
        query = projectIds.Count == 0
            ? query.Where(x => x.ProjectId == null)
            : query.Where(x => x.ProjectId == null || projectIds.Contains(x.ProjectId.Value));

        RefAsync<int> total = 0;
        var items = await query
            .OrderBy(x => x.UpdatedAt ?? x.CreatedAt, OrderByType.Desc)
            .Select(x => new OaKnowledgeDocumentDto
            {
                Id = x.Id,
                ProjectId = x.ProjectId,
                Title = x.Title,
                CurrentVersionId = x.CurrentVersionId,
                Visibility = x.Visibility,
                Status = x.Status,
                Revision = x.Revision,
                CreatedBy = x.CreatedBy,
                CreatedAt = x.CreatedAt,
                UpdatedBy = x.UpdatedBy,
                UpdatedAt = x.UpdatedAt
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<OaKnowledgeDocumentDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaKnowledgeDocumentDto?> GetDocumentAsync(Guid orgId, Guid userId, Guid id)
    {
        await EnsureOrgEmployeeAsync(orgId, userId);
        var document = await db.Queryable<OaKnowledgeDocument>()
            .Where(x => x.Id == id && x.OrgId == orgId)
            .FirstAsync();
        if (document == null || !await CanAccessProjectAsync(orgId, userId, document.ProjectId)) return null;

        OaKnowledgeVersionDto? currentVersion = null;
        if (document.CurrentVersionId.HasValue)
        {
            currentVersion = await db.Queryable<OaKnowledgeVersion>()
                .Where(x => x.Id == document.CurrentVersionId.Value && x.DocumentId == document.Id)
                .Select(x => new OaKnowledgeVersionDto
                {
                    Id = x.Id,
                    DocumentId = x.DocumentId,
                    VersionNo = x.VersionNo,
                    Content = x.Content,
                    Checksum = x.Checksum,
                    VersionNote = x.VersionNote,
                    CreatedBy = x.CreatedBy,
                    CreatedAt = x.CreatedAt
                })
                .FirstAsync();
        }

        return MapDocument(document, currentVersion);
    }

    public async Task<Guid> CreateDocumentAsync(Guid orgId, Guid userId, CreateOaKnowledgeDocumentInput input)
    {
        await EnsureOrgEmployeeAsync(orgId, userId);
        var title = input.Title.Trim();
        if (string.IsNullOrWhiteSpace(title)) throw new UserFriendlyException("知识文档标题不能为空。");
        var visibility = input.Visibility.Trim().ToUpperInvariant();
        if (visibility != TeamVisibility) throw new UserFriendlyException("当前只支持 TEAM 可见范围。");
        if (!await CanAccessProjectAsync(orgId, userId, input.ProjectId))
            throw new UserFriendlyException("项目不存在或你不是项目成员。");

        var id = IdGenerator.New();
        await db.Insertable(new OaKnowledgeDocument
        {
            Id = id,
            OrgId = orgId,
            ProjectId = input.ProjectId,
            Title = title,
            Visibility = visibility,
            Status = DraftStatus,
            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<PageResult<OaKnowledgeVersionDto>> GetVersionsAsync(
        Guid orgId,
        Guid userId,
        Guid documentId,
        OaKnowledgeVersionQuery input)
    {
        await GetAccessibleDocumentAsync(orgId, userId, documentId);
        RefAsync<int> total = 0;
        var items = await db.Queryable<OaKnowledgeVersion>()
            .Where(x => x.DocumentId == documentId)
            .OrderBy(x => x.VersionNo, OrderByType.Desc)
            .Select(x => new OaKnowledgeVersionDto
            {
                Id = x.Id,
                DocumentId = x.DocumentId,
                VersionNo = x.VersionNo,
                Content = x.Content,
                Checksum = x.Checksum,
                VersionNote = x.VersionNote,
                CreatedBy = x.CreatedBy,
                CreatedAt = x.CreatedAt
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<OaKnowledgeVersionDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaKnowledgeVersionDto> CreateVersionAsync(
        Guid orgId,
        Guid userId,
        Guid documentId,
        CreateOaKnowledgeVersionInput input)
    {
        var document = await GetAccessibleDocumentAsync(orgId, userId, documentId);
        if (document.Status != DraftStatus) throw new UserFriendlyException("当前知识文档状态不能新增版本。");
        if (string.IsNullOrWhiteSpace(input.Content)) throw new UserFriendlyException("知识文档内容不能为空。");

        var now = DateTime.UtcNow;
        var versionId = IdGenerator.New();
        var checksum = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(input.Content))).ToLowerInvariant();
        var versionNote = string.IsNullOrWhiteSpace(input.VersionNote) ? null : input.VersionNote.Trim();

        await unitOfWork.BeginAsync();
        try
        {
            var latest = await db.Queryable<OaKnowledgeVersion>()
                .Where(x => x.DocumentId == documentId)
                .OrderBy(x => x.VersionNo, OrderByType.Desc)
                .FirstAsync();
            var versionNo = (latest?.VersionNo ?? 0) + 1;
            var changed = await db.Updateable<OaKnowledgeDocument>()
                .SetColumns(x => new OaKnowledgeDocument
                {
                    CurrentVersionId = versionId,
                    Revision = x.Revision + 1,
                    UpdatedBy = userId,
                    UpdatedAt = now
                })
                .Where(x => x.Id == documentId && x.OrgId == orgId && x.Status == DraftStatus &&
                    x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("知识文档已被其他人修改，请刷新后重试。");

            var version = new OaKnowledgeVersion
            {
                Id = versionId,
                DocumentId = documentId,
                VersionNo = versionNo,
                Content = input.Content,
                Checksum = checksum,
                VersionNote = versionNote,
                CreatedBy = userId,
                CreatedAt = now
            };
            await db.Insertable(version).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return MapVersion(version);
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task<OaKnowledgeDocument> GetAccessibleDocumentAsync(Guid orgId, Guid userId, Guid id)
    {
        await EnsureOrgEmployeeAsync(orgId, userId);
        var document = await db.Queryable<OaKnowledgeDocument>()
            .Where(x => x.Id == id && x.OrgId == orgId)
            .FirstAsync();
        if (document == null || !await CanAccessProjectAsync(orgId, userId, document.ProjectId))
            throw new UserFriendlyException("知识文档不存在或你无权访问。");
        return document;
    }

    private async Task EnsureOrgEmployeeAsync(Guid orgId, Guid userId)
    {
        if (!await db.Queryable<SEmployee>().AnyAsync(x => x.OrgId == orgId && x.UserId == userId && x.State == 1))
            throw new UserFriendlyException("当前账号不是本组织有效员工。");
    }

    private async Task<List<Guid>> GetProjectIdsAsync(Guid orgId, Guid userId) =>
        await db.Queryable<OaProjectMember, OaProject>((member, project) =>
                new object[] { JoinType.Inner, member.ProjectId == project.Id })
            .Where((member, project) => member.UserId == userId && project.OrgId == orgId)
            .Select((member, project) => project.Id)
            .ToListAsync();

    private async Task<bool> CanAccessProjectAsync(Guid orgId, Guid userId, Guid? projectId)
    {
        if (!projectId.HasValue) return true;
        return await db.Queryable<OaProjectMember, OaProject>((member, project) =>
                new object[] { JoinType.Inner, member.ProjectId == project.Id })
            .Where((member, project) => member.UserId == userId && member.ProjectId == projectId.Value &&
                project.OrgId == orgId)
            .AnyAsync();
    }

    private static OaKnowledgeDocumentDto MapDocument(
        OaKnowledgeDocument document,
        OaKnowledgeVersionDto? currentVersion) => new()
    {
        Id = document.Id,
        ProjectId = document.ProjectId,
        Title = document.Title,
        CurrentVersionId = document.CurrentVersionId,
        Visibility = document.Visibility,
        Status = document.Status,
        Revision = document.Revision,
        CreatedBy = document.CreatedBy,
        CreatedAt = document.CreatedAt,
        UpdatedBy = document.UpdatedBy,
        UpdatedAt = document.UpdatedAt,
        CurrentVersion = currentVersion
    };

    private static OaKnowledgeVersionDto MapVersion(OaKnowledgeVersion version) => new()
    {
        Id = version.Id,
        DocumentId = version.DocumentId,
        VersionNo = version.VersionNo,
        Content = version.Content,
        Checksum = version.Checksum,
        VersionNote = version.VersionNote,
        CreatedBy = version.CreatedBy,
        CreatedAt = version.CreatedAt
    };
}
