using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.ServiceDesk.Entities;

[SugarTable("sd_request")]
public class ServiceDeskRequest : Entity<Guid>
{
    public ServiceDeskRequest() { }
    public ServiceDeskRequest(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "create_command_id")] public Guid CreateCommandId { get; set; }
    [SugarColumn(ColumnName = "title", Length = 200)] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "description", Length = 2000, IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "status", Length = 20)] public string Status { get; set; } = ServiceDeskStatuses.Open;
    [SugarColumn(ColumnName = "requester_user_id")] public Guid RequesterUserId { get; set; }
    [SugarColumn(ColumnName = "assignee_user_id", IsNullable = true)] public Guid? AssigneeUserId { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; } = 1;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
