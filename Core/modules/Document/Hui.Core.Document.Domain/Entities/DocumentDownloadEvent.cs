using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.Document.Entities;

[SugarTable("document_download_event")]
public class DocumentDownloadEvent : Entity<Guid>
{
    public DocumentDownloadEvent() { }
    public DocumentDownloadEvent(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "task_id")] public Guid TaskId { get; set; }
    [SugarColumn(ColumnName = "ticket_id", IsNullable = true)] public Guid? TicketId { get; set; }
    [SugarColumn(ColumnName = "event_type", Length = 40)] public string EventType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "message", Length = 1000, IsNullable = true)] public string? Message { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
