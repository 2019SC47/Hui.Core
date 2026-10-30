using System.ComponentModel.DataAnnotations;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.ServiceDesk.Entities;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ServiceDesk;

public sealed class ServiceDeskRequestService(ISqlSugarClient db, IUnitOfWork unitOfWork) : IServiceDeskRequestService, ITransientDependency
{
    public Task<ServiceDeskCreateResult> CreateAsync(Guid orgId, Guid actorUserId, CreateServiceDeskRequestInput input)
    {
        Validate(input);
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("命令不能为空。");
        if (string.IsNullOrWhiteSpace(input.Title)) throw new UserFriendlyException("标题不能为空。");
        var title = input.Title.Trim();
        var description = Optional(input.Description);
        return InTransactionAsync(async () =>
        {
            if (!await IsActiveEmployeeAsync(orgId, actorUserId))
                throw new UserFriendlyException("你不是当前组织的在职员工。");
            var existing = await db.Queryable<ServiceDeskRequest>()
                .Where(x => x.OrgId == orgId && x.RequesterUserId == actorUserId && x.CreateCommandId == input.CommandId)
                .FirstAsync();
            if (existing != null)
            {
                if (existing.Title != title || existing.Description != description)
                    throw new UserFriendlyException("同一命令不能用于不同内容。");
                return new ServiceDeskCreateResult(existing.Id, existing.Revision, true);
            }

            var request = new ServiceDeskRequest(IdGenerator.New())
            {
                OrgId = orgId, CreateCommandId = input.CommandId, Title = title, Description = description,
                Status = ServiceDeskStatuses.Open, RequesterUserId = actorUserId, Revision = 1,
                CreatedBy = actorUserId, CreatedAt = DateTime.UtcNow
            };
            await db.Insertable(request).ExecuteCommandAsync();
            return new ServiceDeskCreateResult(request.Id, request.Revision, false);
        });
    }

    public async Task<PageResult<ServiceDeskRequestDto>> GetMineAsync(Guid orgId, Guid actorUserId, ServiceDeskRequestQuery input)
    {
        Validate(input);
        var keyword = input.Keyword?.Trim();
        var status = NormalizeStatus(input.Status);
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ServiceDeskRequest>()
            .Where(x => x.OrgId == orgId && (x.RequesterUserId == actorUserId || x.AssigneeUserId == actorUserId))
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

    public async Task<ServiceDeskRequestDto?> GetMineAsync(Guid orgId, Guid actorUserId, Guid id)
    {
        var row = await db.Queryable<ServiceDeskRequest>()
            .Where(x => x.OrgId == orgId && x.Id == id && (x.RequesterUserId == actorUserId || x.AssigneeUserId == actorUserId))
            .FirstAsync();
        if (row == null) return null;
        var dto = ToDto(row);
        await FillRequestNamesAsync(orgId, [dto]);
        return dto;
    }

    public async Task<PageResult<ServiceDeskNoteDto>> GetNotesAsync(Guid orgId, Guid actorUserId, Guid requestId, PageRequest input)
    {
        Validate(input);
        if (!await db.Queryable<ServiceDeskRequest>().AnyAsync(x => x.OrgId == orgId && x.Id == requestId
                && (x.RequesterUserId == actorUserId || x.AssigneeUserId == actorUserId)))
            throw new UserFriendlyException("工单不存在。");
        return await LoadNotesAsync(orgId, requestId, input);
    }

    private async Task<PageResult<ServiceDeskNoteDto>> LoadNotesAsync(Guid orgId, Guid requestId, PageRequest input)
    {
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

    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static void Validate(object input)
    {
        var results = new List<ValidationResult>();
        if (!Validator.TryValidateObject(input, new ValidationContext(input), results, true))
            throw new UserFriendlyException(results[0].ErrorMessage!);
    }
}
