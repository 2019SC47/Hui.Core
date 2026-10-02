using SqlSugar;

namespace Hui.Core.OA.Entities;

[SugarTable("oa_official_document")]
public class OaOfficialDocument
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "direction")] public string Direction { get; set; } = "OUTGOING";
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "document_no", IsNullable = true)] public string? DocumentNo { get; set; }
    [SugarColumn(ColumnName = "current_revision_id", IsNullable = true)] public Guid? CurrentRevisionId { get; set; }
    [SugarColumn(ColumnName = "issued_revision_id", IsNullable = true)] public Guid? IssuedRevisionId { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "DRAFT";
    [SugarColumn(ColumnName = "archive_status")] public string ArchiveStatus { get; set; } = "NONE";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "issue_command_id", IsNullable = true)] public Guid? IssueCommandId { get; set; }
    [SugarColumn(ColumnName = "archive_command_id", IsNullable = true)] public Guid? ArchiveCommandId { get; set; }
    [SugarColumn(ColumnName = "issued_by", IsNullable = true)] public Guid? IssuedBy { get; set; }
    [SugarColumn(ColumnName = "issued_at", IsNullable = true)] public DateTime? IssuedAt { get; set; }
    [SugarColumn(ColumnName = "archived_by", IsNullable = true)] public Guid? ArchivedBy { get; set; }
    [SugarColumn(ColumnName = "archived_at", IsNullable = true)] public DateTime? ArchivedAt { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("oa_official_revision")]
public class OaOfficialRevision
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "document_id")] public Guid DocumentId { get; set; }
    [SugarColumn(ColumnName = "version_no")] public int VersionNo { get; set; }
    [SugarColumn(ColumnName = "content")] public string Content { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "checksum")] public string Checksum { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("oa_circulation")]
public class OaCirculation
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "document_id")] public Guid DocumentId { get; set; }
    [SugarColumn(ColumnName = "revision_id")] public Guid RevisionId { get; set; }
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "due_at", IsNullable = true)] public DateTime? DueAt { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "OPEN";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("oa_circulation_recipient")]
public class OaCirculationRecipient
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "circulation_id")] public Guid CirculationId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "received_at", IsNullable = true)] public DateTime? ReceivedAt { get; set; }
    [SugarColumn(ColumnName = "read_at", IsNullable = true)] public DateTime? ReadAt { get; set; }
    [SugarColumn(ColumnName = "acknowledged_at", IsNullable = true)] public DateTime? AcknowledgedAt { get; set; }
    [SugarColumn(ColumnName = "ack_command_id", IsNullable = true)] public Guid? AckCommandId { get; set; }
    [SugarColumn(ColumnName = "comment", IsNullable = true)] public string? Comment { get; set; }
}
