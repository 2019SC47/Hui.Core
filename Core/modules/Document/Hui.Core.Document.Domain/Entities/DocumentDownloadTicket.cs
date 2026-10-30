using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.Document.Entities;

[SugarTable("document_download_ticket")]
public class DocumentDownloadTicket : Entity<Guid>
{
    public DocumentDownloadTicket() { }
    public DocumentDownloadTicket(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "task_id")] public Guid TaskId { get; set; }
    [SugarColumn(ColumnName = "artifact_id")] public Guid ArtifactId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "subject_type", Length = 20)] public string SubjectType { get; set; } = "user";
    [SugarColumn(ColumnName = "subject_id")] public Guid SubjectId { get; set; }
    [SugarColumn(ColumnName = "token_hash", Length = 64)] public string TokenHash { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "expires_at")] public DateTime ExpiresAt { get; set; }
    [SugarColumn(ColumnName = "revoked_at", IsNullable = true)] public DateTime? RevokedAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
