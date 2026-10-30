using System.ComponentModel.DataAnnotations;
using Hui.Core.CRM.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.CRM.Admin;

public sealed class CrmLeadAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ICrmLeadAdminService, ITransientDependency
{
    public async Task<PageResult<CrmLeadDto>> GetLeadsAsync(Guid orgId, CrmLeadQuery input)
    {
        Validate(input);
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<CrmLead>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.OwnerUserId.HasValue, x => x.OwnerUserId == input.OwnerUserId!.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Title.Contains(keyword!) || x.CompanyName.Contains(keyword!))
            .OrderByDescending(x => x.CreatedAt).OrderBy(x => x.Id)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        var dtos = rows.Select(ToDto).ToList();
        await SetOwnerNamesAsync(orgId, dtos);
        return new(dtos, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<CrmLeadDto?> GetLeadAsync(Guid orgId, Guid id)
    {
        var lead = await db.Queryable<CrmLead>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (lead == null) return null;
        var dto = ToDto(lead);
        await SetOwnerNamesAsync(orgId, [dto]);
        return dto;
    }

    public async Task<CrmLeadSaveResult> SaveLeadAsync(Guid orgId, Guid actorUserId, SaveCrmLeadInput input)
    {
        Validate(input);
        if (string.IsNullOrWhiteSpace(input.Title) || string.IsNullOrWhiteSpace(input.CompanyName))
            throw new UserFriendlyException("线索标题和公司名称不能为空。");
        if (input.OwnerUserId == Guid.Empty || !await db.Queryable<SEmployee>()
                .AnyAsync(x => x.OrgId == orgId && x.UserId == input.OwnerUserId && x.State == 1))
            throw new UserFriendlyException("负责人不在当前组织或已离职。");
        var now = DateTime.UtcNow;
        if (!input.Id.HasValue)
        {
            var lead = new CrmLead(IdGenerator.New())
            {
                OrgId = orgId, Title = input.Title.Trim(), CompanyName = input.CompanyName.Trim(),
                ContactName = Optional(input.ContactName), ContactPhone = Optional(input.ContactPhone),
                OwnerUserId = input.OwnerUserId, Description = Optional(input.Description),
                Revision = 1, CreatedBy = actorUserId, CreatedAt = now
            };
            await db.Insertable(lead).ExecuteCommandAsync();
            return new(lead.Id, lead.Revision);
        }
        if (!input.ExpectedRevision.HasValue)
            throw new UserFriendlyException("编辑线索必须提供当前版本号。");
        var changed = await db.Updateable<CrmLead>().SetColumns(x => new CrmLead
        {
            Title = input.Title.Trim(), CompanyName = input.CompanyName.Trim(),
            ContactName = Optional(input.ContactName), ContactPhone = Optional(input.ContactPhone),
            OwnerUserId = input.OwnerUserId, Description = Optional(input.Description),
            Revision = x.Revision + 1, UpdatedBy = actorUserId, UpdatedAt = now
        }).Where(x => x.OrgId == orgId && x.Id == input.Id.Value && x.Revision == input.ExpectedRevision.Value)
            .ExecuteCommandAsync();
        if (changed != 1) throw new UserFriendlyException("线索不存在或已被修改，请刷新后重试。");
        return new(input.Id.Value, input.ExpectedRevision.Value + 1);
    }

    public async Task<PageResult<CrmOwnerDto>> GetOwnersAsync(Guid orgId, CrmOwnerQuery input)
    {
        Validate(input);
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var owners = await db.Queryable<SEmployee>()
            .Where(x => x.OrgId == orgId && x.State == 1)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Name.Contains(keyword!) || x.EmployeeNo.Contains(keyword!))
            .OrderBy(x => x.EmployeeNo).OrderBy(x => x.Id)
            .Select(x => new CrmOwnerDto { UserId = x.UserId, Name = x.Name, EmployeeNo = x.EmployeeNo })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(owners, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<CrmActivityDto>> GetActivitiesAsync(Guid orgId, Guid leadId, PageRequest input)
    {
        Validate(input);
        if (!await db.Queryable<CrmLead>().AnyAsync(x => x.OrgId == orgId && x.Id == leadId))
            throw new UserFriendlyException("线索不存在。");
        RefAsync<int> total = 0;
        var activities = await db.Queryable<CrmActivity>().Where(x => x.OrgId == orgId && x.LeadId == leadId)
            .OrderByDescending(x => x.OccurredAt).OrderByDescending(x => x.CreatedAt).OrderBy(x => x.Id)
            .Select(x => new CrmActivityDto { Id = x.Id, Content = x.Content, OccurredAt = x.OccurredAt,
                CreatedBy = x.CreatedBy, CreatedAt = x.CreatedAt })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        var userIds = activities.Select(x => x.CreatedBy).Distinct().ToList();
        if (userIds.Count > 0)
        {
            var employees = await db.Queryable<SEmployee>().Where(x => x.OrgId == orgId && userIds.Contains(x.UserId))
                .Select(x => new { x.UserId, x.Name }).ToListAsync();
            var names = employees.GroupBy(x => x.UserId).ToDictionary(x => x.Key, x => x.First().Name);
            foreach (var activity in activities) activity.CreatedByName = names.GetValueOrDefault(activity.CreatedBy);
        }
        return new(activities, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<CrmActivityResult> AddActivityAsync(Guid orgId, Guid actorUserId, Guid leadId, AddCrmActivityInput input)
    {
        Validate(input);
        if (input.CommandId == Guid.Empty || input.OccurredAt == default || string.IsNullOrWhiteSpace(input.Content))
            throw new UserFriendlyException("跟进命令、发生时间和内容不能为空。");
        var content = input.Content.Trim();
        var ticks = input.OccurredAt.UtcTicks;
        var occurredAt = new DateTime(ticks - ticks % 10, DateTimeKind.Utc);
        var ownsTransaction = !unitOfWork.IsActive;
        if (ownsTransaction) await unitOfWork.BeginAsync();
        try
        {
            if (!await db.Queryable<CrmLead>().AnyAsync(x => x.OrgId == orgId && x.Id == leadId))
                throw new UserFriendlyException("线索不存在。");
            var replay = await db.Queryable<CrmActivity>()
                .Where(x => x.OrgId == orgId && x.LeadId == leadId && x.CommandId == input.CommandId).FirstAsync();
            if (replay != null)
            {
                if (replay.Content != content || replay.OccurredAt != occurredAt || replay.CreatedBy != actorUserId
                    || replay.LeadRevision != input.ExpectedRevision + 1)
                    throw new UserFriendlyException("同一跟进命令不能用于不同内容。");
                if (ownsTransaction) await unitOfWork.CommitAsync();
                return new(replay.Id, replay.LeadRevision, true);
            }
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<CrmLead>()
                .SetColumns(x => new CrmLead { Revision = x.Revision + 1, UpdatedBy = actorUserId, UpdatedAt = now })
                .Where(x => x.OrgId == orgId && x.Id == leadId && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed != 1)
            {
                replay = await db.Queryable<CrmActivity>()
                    .Where(x => x.OrgId == orgId && x.LeadId == leadId && x.CommandId == input.CommandId).FirstAsync();
                if (replay == null) throw new UserFriendlyException("线索已被修改，请刷新后再登记跟进。");
                if (replay.Content != content || replay.OccurredAt != occurredAt || replay.CreatedBy != actorUserId
                    || replay.LeadRevision != input.ExpectedRevision + 1)
                    throw new UserFriendlyException("同一跟进命令不能用于不同内容。");
                if (ownsTransaction) await unitOfWork.CommitAsync();
                return new(replay.Id, replay.LeadRevision, true);
            }
            var activity = new CrmActivity(IdGenerator.New())
            {
                OrgId = orgId, LeadId = leadId, CommandId = input.CommandId, Content = content,
                OccurredAt = occurredAt, LeadRevision = input.ExpectedRevision + 1,
                CreatedBy = actorUserId, CreatedAt = now
            };
            await db.Insertable(activity).ExecuteCommandAsync();
            if (ownsTransaction) await unitOfWork.CommitAsync();
            return new(activity.Id, activity.LeadRevision, false);
        }
        catch
        {
            if (ownsTransaction) await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task SetOwnerNamesAsync(Guid orgId, List<CrmLeadDto> leads)
    {
        var userIds = leads.Select(x => x.OwnerUserId).Distinct().ToList();
        if (userIds.Count == 0) return;
        var employees = await db.Queryable<SEmployee>().Where(x => x.OrgId == orgId && userIds.Contains(x.UserId))
            .Select(x => new { x.UserId, x.Name }).ToListAsync();
        var names = employees.GroupBy(x => x.UserId).ToDictionary(x => x.Key, x => x.First().Name);
        foreach (var lead in leads) lead.OwnerName = names.GetValueOrDefault(lead.OwnerUserId);
    }

    private static CrmLeadDto ToDto(CrmLead lead) => new()
    {
        Id = lead.Id, Title = lead.Title, CompanyName = lead.CompanyName, ContactName = lead.ContactName,
        ContactPhone = lead.ContactPhone, OwnerUserId = lead.OwnerUserId, Description = lead.Description,
        Revision = lead.Revision, CreatedAt = lead.CreatedAt, UpdatedAt = lead.UpdatedAt
    };

    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static void Validate(object input)
    {
        var results = new List<ValidationResult>();
        if (!Validator.TryValidateObject(input, new ValidationContext(input), results, true))
            throw new UserFriendlyException(results[0].ErrorMessage!);
    }
}
