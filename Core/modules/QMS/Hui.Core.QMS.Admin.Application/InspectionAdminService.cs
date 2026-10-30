using System.ComponentModel.DataAnnotations;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.QMS.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.QMS.Admin;

public sealed class InspectionAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : IInspectionAdminService, ITransientDependency
{
    public async Task<PageResult<InspectionItemDto>> GetItemsAsync(Guid orgId, InspectionQuery input)
    {
        RequireOrg(orgId);
        ValidateInput(input);
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<InspectionItem>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled!.Value)
            .WhereIF(!string.IsNullOrEmpty(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.Code)
            .OrderBy(x => x.Id)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows.Select(MapItem).ToList(), total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<InspectionItemDto?> GetItemAsync(Guid orgId, Guid id)
    {
        RequireOrg(orgId);
        var row = await db.Queryable<InspectionItem>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (row == null) return null;
        return MapItem(row);
    }

    public async Task<InspectionItemDto> SaveItemAsync(Guid orgId, Guid userId, SaveInspectionItemInput input)
    {
        RequireOrg(orgId);
        if (userId == Guid.Empty) throw new UnauthorizedAccessException();
        ValidateInput(input);
        var id = input.Id ?? IdGenerator.New();
        var code = input.Code.Trim();
        var name = input.Name.Trim();
        var unit = input.Unit?.Trim();
        if (string.IsNullOrEmpty(unit)) unit = null;
        if (await db.Queryable<InspectionItem>().AnyAsync(x => x.OrgId == orgId && x.Code == code && x.Id != id))
            throw new UserFriendlyException("当前组织已有相同检验项目编码。");
        var now = DateTime.UtcNow;
        int revision;
        if (input.Id.HasValue)
        {
            var affected = await db.Updateable<InspectionItem>().SetColumns(x => new InspectionItem
            {
                Code = code, Name = name, MeasurementType = input.MeasurementType, Unit = unit,
                Enabled = input.Enabled, Revision = x.Revision + 1, UpdatedBy = userId, UpdatedAt = now
            }).Where(x => x.OrgId == orgId && x.Id == id && x.Revision == input.ExpectedRevision!.Value)
                .ExecuteCommandAsync();
            if (affected != 1) throw new UserFriendlyException("检验项目不存在、不属于当前组织或已被更新，请刷新后重试。");
            revision = input.ExpectedRevision!.Value + 1;
        }
        else
        {
            await db.Insertable(new InspectionItem
            {
                Id = id, OrgId = orgId, Code = code, Name = name, MeasurementType = input.MeasurementType,
                Unit = unit, Enabled = input.Enabled, Revision = 0, CreatedBy = userId, CreatedAt = now
            }).ExecuteCommandAsync();
            revision = 0;
        }
        return new() { Id = id, Code = code, Name = name, MeasurementType = input.MeasurementType, Unit = unit, Enabled = input.Enabled, Revision = revision };
    }

    public async Task<PageResult<InspectionPlanDto>> GetPlansAsync(Guid orgId, InspectionQuery input)
    {
        RequireOrg(orgId);
        ValidateInput(input);
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<InspectionPlan>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled!.Value)
            .WhereIF(!string.IsNullOrEmpty(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.Code)
            .OrderBy(x => x.Id)
            .Select(x => new InspectionPlanDto { Id = x.Id, Code = x.Code, Name = x.Name, Enabled = x.Enabled, Revision = x.Revision })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<InspectionPlanDetailDto?> GetPlanAsync(Guid orgId, Guid id)
    {
        RequireOrg(orgId);
        var plan = await db.Queryable<InspectionPlan>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (plan == null) return null;
        var lines = await db.Queryable<InspectionPlanLine, InspectionItem>((line, item) =>
                new object[] { JoinType.Inner, line.InspectionItemId == item.Id && line.OrgId == item.OrgId })
            .Where((line, item) => line.PlanId == id && line.OrgId == orgId)
            .OrderBy((line, item) => line.LineNo)
            .Select((line, item) => new InspectionPlanLineDto
            {
                LineNo = line.LineNo, InspectionItemId = item.Id, ItemCode = item.Code, ItemName = item.Name,
                MeasurementType = item.MeasurementType, Unit = item.Unit, ItemEnabled = item.Enabled,
                AcceptanceCriteria = line.AcceptanceCriteria, IsRequired = line.IsRequired
            }).ToListAsync();
        return new() { Id = plan.Id, Code = plan.Code, Name = plan.Name, Enabled = plan.Enabled, Revision = plan.Revision, Lines = lines };
    }

    public async Task<InspectionPlanDetailDto> SavePlanAsync(Guid orgId, Guid userId, SaveInspectionPlanInput input)
    {
        RequireOrg(orgId);
        if (userId == Guid.Empty) throw new UnauthorizedAccessException();
        ValidateInput(input);
        var id = input.Id ?? IdGenerator.New();
        var code = input.Code.Trim();
        var name = input.Name.Trim();
        var itemIds = input.Lines.Select(x => x.InspectionItemId).ToList();
        var items = await db.Queryable<InspectionItem>().Where(x => x.OrgId == orgId && x.Enabled && itemIds.Contains(x.Id)).ToListAsync();
        if (items.Count != itemIds.Count) throw new UserFriendlyException("方案包含不存在、不属于当前组织或已停用的检验项目。");
        if (await db.Queryable<InspectionPlan>().AnyAsync(x => x.OrgId == orgId && x.Code == code && x.Id != id))
            throw new UserFriendlyException("当前组织已有相同检验方案编码。");
        var itemMap = items.ToDictionary(x => x.Id);
        var now = DateTime.UtcNow;
        var lines = input.Lines.Select((line, index) => new InspectionPlanLine
        {
            Id = IdGenerator.New(), OrgId = orgId, PlanId = id, LineNo = index + 1,
            InspectionItemId = line.InspectionItemId, AcceptanceCriteria = line.AcceptanceCriteria.Trim(), IsRequired = line.IsRequired
        }).ToList();
        var ownsTransaction = !unitOfWork.IsActive;
        if (ownsTransaction) await unitOfWork.BeginAsync();
        try
        {
            var revision = 0;
            if (input.Id.HasValue)
            {
                var affected = await db.Updateable<InspectionPlan>().SetColumns(x => new InspectionPlan
                {
                    Code = code, Name = name, Enabled = input.Enabled, Revision = x.Revision + 1,
                    UpdatedBy = userId, UpdatedAt = now
                }).Where(x => x.OrgId == orgId && x.Id == id && x.Revision == input.ExpectedRevision!.Value)
                    .ExecuteCommandAsync();
                if (affected != 1) throw new UserFriendlyException("检验方案不存在、不属于当前组织或已被更新，请刷新后重试。");
                revision = input.ExpectedRevision!.Value + 1;
                await db.Deleteable<InspectionPlanLine>().Where(x => x.OrgId == orgId && x.PlanId == id).ExecuteCommandAsync();
            }
            else
            {
                await db.Insertable(new InspectionPlan { Id = id, OrgId = orgId, Code = code, Name = name, Enabled = input.Enabled, Revision = 0, CreatedBy = userId, CreatedAt = now }).ExecuteCommandAsync();
            }
            await db.Insertable(lines).ExecuteCommandAsync();
            if (ownsTransaction) await unitOfWork.CommitAsync();
            return new()
            {
                Id = id, Code = code, Name = name, Enabled = input.Enabled, Revision = revision,
                Lines = lines.Select(line =>
                {
                    var item = itemMap[line.InspectionItemId];
                    return new InspectionPlanLineDto
                    {
                        LineNo = line.LineNo, InspectionItemId = item.Id, ItemCode = item.Code, ItemName = item.Name,
                        MeasurementType = item.MeasurementType, Unit = item.Unit, ItemEnabled = item.Enabled,
                        AcceptanceCriteria = line.AcceptanceCriteria, IsRequired = line.IsRequired
                    };
                }).ToList()
            };
        }
        catch
        {
            if (ownsTransaction) await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private static InspectionItemDto MapItem(InspectionItem item) => new()
    {
        Id = item.Id, Code = item.Code, Name = item.Name, MeasurementType = item.MeasurementType,
        Unit = item.Unit, Enabled = item.Enabled, Revision = item.Revision
    };

    private static void RequireOrg(Guid orgId)
    {
        if (orgId == Guid.Empty) throw new UnauthorizedAccessException();
    }

    private static void ValidateInput(object input)
    {
        var results = new List<ValidationResult>();
        if (!Validator.TryValidateObject(input, new ValidationContext(input), results, true))
            throw new UserFriendlyException(results[0].ErrorMessage!);
    }
}
