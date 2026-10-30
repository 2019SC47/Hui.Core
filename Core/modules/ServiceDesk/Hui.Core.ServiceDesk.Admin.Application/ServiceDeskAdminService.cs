using System.ComponentModel.DataAnnotations;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.ServiceDesk.Entities;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ServiceDesk.Admin;

public sealed class ServiceDeskAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : IServiceDeskAdminService, ITransientDependency
{
    public async Task<PageResult<ServiceDeskRequestDto>> GetRequestsAsync(Guid orgId, ServiceDeskRequestQuery input)
    {
        Validate(input);
        var keyword = input.Keyword?.Trim();
        var status = NormalizeStatus(input.Status);
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ServiceDeskRequest>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.RequesterUserId.HasValue, x => x.RequesterUserId == input.RequesterUserId!.Value)
            .WhereIF(input.AssigneeUserId.HasValue, x => x.AssigneeUserId == input.AssigneeUserId!.Value)
            .WhereIF(status != null, x => x.Status == status)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Title.Contains(keyword!))
            .OrderByDescending(x => x.CreatedAt).OrderBy(x => x.Id)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        var dtos = rows.Select(ToDto).ToList();
        await FillRequestNamesAsync(orgId, dtos);
        return new(dtos, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ServiceDeskRequestDto?> GetRequestAsync(Guid orgId, Guid id)
    {
        var row = await db.Queryable<ServiceDeskRequest>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (row == null) return null;
        var dto = ToDto(row);
        await FillRequestNamesAsync(orgId, [dto]);
        return dto;
    }

    public async Task<PageResult<ServiceDeskHandlerDto>> GetHandlersAsync(Guid orgId, ServiceDeskHandlerQuery input)
    {
        Validate(input);
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var handlers = await db.Queryable<SEmployee>()
            .Where(x => x.OrgId == orgId && x.State == 1)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Name.Contains(keyword!) || x.EmployeeNo.Contains(keyword!))
            .OrderBy(x => x.EmployeeNo).OrderBy(x => x.Id)
            .Select(x => new ServiceDeskHandlerDto { UserId = x.UserId, Name = x.Name, EmployeeNo = x.EmployeeNo })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(handlers, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<ServiceDeskNoteDto>> GetNotesAsync(Guid orgId, Guid requestId, PageRequest input)
    {
        Validate(input);
        if (!await db.Queryable<ServiceDeskRequest>().AnyAsync(x => x.OrgId == orgId && x.Id == requestId))
            throw new UserFriendlyException("工单不存在。");
        RefAsync<int> total = 0;
        var notes = await db.Queryable<ServiceDeskNote>().Where(x => x.OrgId == orgId && x.RequestId == requestId)
            .OrderByDescending(x => x.CreatedAt).OrderBy(x => x.Id)
            .Select(x => new ServiceDeskNoteDto
            {
                Id = x.Id, Kind = x.Kind, Content = x.Content, AssigneeUserId = x.AssigneeUserId,
                RequestRevision = x.RequestRevision, CreatedBy = x.CreatedBy, CreatedAt = x.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillNoteNamesAsync(orgId, notes);
        return new(notes, total.Value, input.PageIndex, input.PageSize);
    }

    public Task<ServiceDeskCommandResult> AssignAsync(Guid orgId, Guid actorUserId, Guid requestId, AssignServiceDeskRequestInput input)
    {
        Validate(input);
        if (input.CommandId == Guid.Empty || string.IsNullOrWhiteSpace(input.Content))
            throw new UserFriendlyException("命令和处理说明不能为空。");
        if (input.AssigneeUserId == Guid.Empty)
            throw new UserFriendlyException("处理人不在当前组织或已离职。");
        var content = input.Content.Trim();
        return InTransactionAsync(async () =>
        {
            var current = await db.Queryable<ServiceDeskRequest>().Where(x => x.OrgId == orgId && x.Id == requestId).FirstAsync();
            if (current == null) throw new UserFriendlyException("工单不存在。");
            var note = await FindNoteAsync(orgId, requestId, input.CommandId);
            if (note != null)
            {
                if (!SameAssign(note, actorUserId, input, content))
                    throw new UserFriendlyException("同一命令不能用于不同内容。");
                return new ServiceDeskCommandResult(current.Id, note.RequestRevision, current.Status, true);
            }

            var nextStatus = NextAssignStatus(current.Status);
            if (!await IsActiveEmployeeAsync(orgId, input.AssigneeUserId))
                throw new UserFriendlyException("处理人不在当前组织或已离职。");
            var currentStatus = current.Status;
            var assigneeUserId = input.AssigneeUserId;
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<ServiceDeskRequest>()
                .SetColumns(x => new ServiceDeskRequest
                {
                    Status = nextStatus, AssigneeUserId = assigneeUserId, Revision = x.Revision + 1,
                    UpdatedBy = actorUserId, UpdatedAt = now
                })
                .Where(x => x.OrgId == orgId && x.Id == requestId && x.Revision == input.ExpectedRevision && x.Status == currentStatus)
                .ExecuteCommandAsync();
            if (changed != 1) return await ReplayAssignAsync(orgId, actorUserId, requestId, input, content, nextStatus);
            await db.Insertable(new ServiceDeskNote(IdGenerator.New())
            {
                OrgId = orgId, RequestId = requestId, CommandId = input.CommandId, Kind = ServiceDeskNoteKinds.Assign,
                Content = content, AssigneeUserId = assigneeUserId, RequestRevision = input.ExpectedRevision + 1,
                CreatedBy = actorUserId, CreatedAt = now
            }).ExecuteCommandAsync();
            return new ServiceDeskCommandResult(requestId, input.ExpectedRevision + 1, nextStatus, false);
        });
    }

    public Task<ServiceDeskCommandResult> AddNoteAsync(Guid orgId, Guid actorUserId, Guid requestId, AddServiceDeskNoteInput input)
    {
        Validate(input);
        if (input.CommandId == Guid.Empty || string.IsNullOrWhiteSpace(input.Content))
            throw new UserFriendlyException("命令和处理说明不能为空。");
        var content = input.Content.Trim();
        return InTransactionAsync(async () =>
        {
            var current = await db.Queryable<ServiceDeskRequest>().Where(x => x.OrgId == orgId && x.Id == requestId).FirstAsync();
            if (current == null) throw new UserFriendlyException("工单不存在。");
            var note = await FindNoteAsync(orgId, requestId, input.CommandId);
            if (note != null)
            {
                if (!SameHandle(note, actorUserId, input, content))
                    throw new UserFriendlyException("同一命令不能用于不同内容。");
                return new ServiceDeskCommandResult(current.Id, note.RequestRevision, current.Status, true);
            }

            if (current.Status == ServiceDeskStatuses.Open) throw new UserFriendlyException("请先指派处理人。");
            if (current.Status is not (ServiceDeskStatuses.Assigned or ServiceDeskStatuses.Processing))
                throw new UserFriendlyException("当前状态不能登记处理。");
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<ServiceDeskRequest>()
                .SetColumns(x => new ServiceDeskRequest
                {
                    Status = ServiceDeskStatuses.Processing, Revision = x.Revision + 1,
                    UpdatedBy = actorUserId, UpdatedAt = now
                })
                .Where(x => x.OrgId == orgId && x.Id == requestId && x.Revision == input.ExpectedRevision
                    && (x.Status == ServiceDeskStatuses.Assigned || x.Status == ServiceDeskStatuses.Processing))
                .ExecuteCommandAsync();
            if (changed != 1) return await ReplayHandleAsync(orgId, actorUserId, requestId, input, content);
            await db.Insertable(new ServiceDeskNote(IdGenerator.New())
            {
                OrgId = orgId, RequestId = requestId, CommandId = input.CommandId, Kind = ServiceDeskNoteKinds.Handle,
                Content = content, RequestRevision = input.ExpectedRevision + 1, CreatedBy = actorUserId, CreatedAt = now
            }).ExecuteCommandAsync();
            return new ServiceDeskCommandResult(requestId, input.ExpectedRevision + 1, ServiceDeskStatuses.Processing, false);
        });
    }

    private async Task<ServiceDeskCommandResult> ReplayAssignAsync(
        Guid orgId, Guid actorUserId, Guid requestId, AssignServiceDeskRequestInput input, string content, string nextStatus)
    {
        var note = await FindNoteAsync(orgId, requestId, input.CommandId);
        if (note == null) throw new UserFriendlyException("工单已被修改，请刷新后重试。");
        if (!SameAssign(note, actorUserId, input, content))
            throw new UserFriendlyException("同一命令不能用于不同内容。");
        var latest = await db.Queryable<ServiceDeskRequest>().Where(x => x.OrgId == orgId && x.Id == requestId).FirstAsync();
        return new ServiceDeskCommandResult(requestId, note.RequestRevision, latest?.Status ?? nextStatus, true);
    }

    private async Task<ServiceDeskCommandResult> ReplayHandleAsync(
        Guid orgId, Guid actorUserId, Guid requestId, AddServiceDeskNoteInput input, string content)
    {
        var note = await FindNoteAsync(orgId, requestId, input.CommandId);
        if (note == null) throw new UserFriendlyException("工单已被修改，请刷新后重试。");
        if (!SameHandle(note, actorUserId, input, content))
            throw new UserFriendlyException("同一命令不能用于不同内容。");
        var latest = await db.Queryable<ServiceDeskRequest>().Where(x => x.OrgId == orgId && x.Id == requestId).FirstAsync();
        return new ServiceDeskCommandResult(requestId, note.RequestRevision, latest?.Status ?? ServiceDeskStatuses.Processing, true);
    }

    private async Task<ServiceDeskNote?> FindNoteAsync(Guid orgId, Guid requestId, Guid commandId) =>
        await db.Queryable<ServiceDeskNote>().Where(x => x.OrgId == orgId && x.RequestId == requestId && x.CommandId == commandId).FirstAsync();

    private static bool SameAssign(ServiceDeskNote note, Guid actorUserId, AssignServiceDeskRequestInput input, string content) =>
        note.Kind == ServiceDeskNoteKinds.Assign && note.Content == content && note.AssigneeUserId == input.AssigneeUserId
        && note.CreatedBy == actorUserId && note.RequestRevision == input.ExpectedRevision + 1;

    private static bool SameHandle(ServiceDeskNote note, Guid actorUserId, AddServiceDeskNoteInput input, string content) =>
        note.Kind == ServiceDeskNoteKinds.Handle && note.Content == content && note.AssigneeUserId == null
        && note.CreatedBy == actorUserId && note.RequestRevision == input.ExpectedRevision + 1;

    private static string NextAssignStatus(string status) => status switch
    {
        ServiceDeskStatuses.Open => ServiceDeskStatuses.Assigned,
        ServiceDeskStatuses.Assigned => ServiceDeskStatuses.Assigned,
        ServiceDeskStatuses.Processing => ServiceDeskStatuses.Processing,
        _ => throw new UserFriendlyException("当前状态不能指派。")
    };

    private async Task FillRequestNamesAsync(Guid orgId, List<ServiceDeskRequestDto> rows)
    {
        var userIds = rows.Select(x => x.RequesterUserId)
            .Concat(rows.Where(x => x.AssigneeUserId.HasValue).Select(x => x.AssigneeUserId!.Value))
            .Distinct().ToList();
        if (userIds.Count == 0) return;
        var names = await LoadNamesAsync(orgId, userIds);
        foreach (var row in rows)
        {
            row.RequesterName = names.GetValueOrDefault(row.RequesterUserId);
            if (row.AssigneeUserId.HasValue) row.AssigneeName = names.GetValueOrDefault(row.AssigneeUserId.Value);
        }
    }

    private async Task FillNoteNamesAsync(Guid orgId, List<ServiceDeskNoteDto> notes)
    {
        var userIds = notes.Select(x => x.CreatedBy).Distinct().ToList();
        if (userIds.Count == 0) return;
        var names = await LoadNamesAsync(orgId, userIds);
        foreach (var note in notes) note.CreatedByName = names.GetValueOrDefault(note.CreatedBy);
    }

    private async Task<Dictionary<Guid, string>> LoadNamesAsync(Guid orgId, List<Guid> userIds)
    {
        var employees = await db.Queryable<SEmployee>().Where(x => x.OrgId == orgId && userIds.Contains(x.UserId))
            .Select(x => new { x.UserId, x.Name }).ToListAsync();
        return employees.GroupBy(x => x.UserId).ToDictionary(x => x.Key, x => x.First().Name);
    }

    private Task<bool> IsActiveEmployeeAsync(Guid orgId, Guid userId) =>
        db.Queryable<SEmployee>().AnyAsync(x => x.OrgId == orgId && x.UserId == userId && x.State == 1);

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

    private static ServiceDeskRequestDto ToDto(ServiceDeskRequest row) => new()
    {
        Id = row.Id, Title = row.Title, Description = row.Description, Status = row.Status,
        RequesterUserId = row.RequesterUserId, AssigneeUserId = row.AssigneeUserId,
        Revision = row.Revision, CreatedAt = row.CreatedAt, UpdatedAt = row.UpdatedAt
    };

    private static string? NormalizeStatus(string? status)
    {
        if (string.IsNullOrWhiteSpace(status)) return null;
        var value = status.Trim();
        if (value is not (ServiceDeskStatuses.Open or ServiceDeskStatuses.Assigned or ServiceDeskStatuses.Processing))
            throw new UserFriendlyException("状态不正确。");
        return value;
    }

    private static void Validate(object input)
    {
        var results = new List<ValidationResult>();
        if (!Validator.TryValidateObject(input, new ValidationContext(input), results, true))
            throw new UserFriendlyException(results[0].ErrorMessage!);
    }
}
