using System.Security.Cryptography;
using System.Text;
using Hui.Core.EAM.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.EAM.Admin;

public sealed class EamAdminService(ISqlSugarClient db) : IEamAdminService, ITransientDependency
{
    public async Task<PageResult<EamEquipmentDto>> GetEquipmentsAsync(Guid orgId, EamEquipmentQuery input)
    {
        RequireOrg(orgId);
        var pageIndex = input.PageIndex < 1 ? 1 : input.PageIndex;
        var pageSize = input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000);
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<EamEquipment>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(!string.IsNullOrEmpty(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled!.Value)
            .OrderByDescending(x => x.UpdatedAt)
            .OrderByDescending(x => x.CreatedAt)
            .OrderByDescending(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        var names = await LoadNamesAsync(orgId, rows.Select(x => x.CreatedBy).Distinct().ToList());
        var items = rows.Select(row => MapEquipment(row, names)).ToList();
        return new(items, total.Value, pageIndex, pageSize);
    }

    public async Task<EamCommandResult> SaveEquipmentAsync(Guid orgId, Guid userId, SaveEquipmentInput input)
    {
        RequireOrg(orgId);
        if (userId == Guid.Empty) throw new UnauthorizedAccessException();
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("命令不能为空。");
        var code = RequireText(input.Code, "编码不能为空。", "编码过长。", 50);
        var name = RequireText(input.Name, "名称不能为空。", "名称过长。", 200);
        var remark = Optional(input.Remark, "备注过长。");
        var hash = Hash(input.Id.HasValue ? "update" : "create", code, name, input.Enabled, remark);
        var replay = await db.Queryable<EamEquipment>()
            .Where(x => x.OrgId == orgId && x.CommandId == input.CommandId).FirstAsync();
        if (replay != null)
        {
            if (replay.ContentHash != hash || (input.Id.HasValue && replay.Id != input.Id.Value))
                throw new UserFriendlyException("同一命令不能用于不同内容。");
            return new() { Id = replay.Id, Revision = replay.Revision, Replayed = true };
        }

        await RequireEmployeeAsync(orgId, userId);
        var now = DateTime.UtcNow;
        if (!input.Id.HasValue)
        {
            if (input.ExpectedRevision != 0) throw new UserFriendlyException("设备已被修改，请刷新后重试。");
            if (await db.Queryable<EamEquipment>().AnyAsync(x => x.OrgId == orgId && x.Code == code))
                throw new UserFriendlyException("设备编码已存在。");
            var row = new EamEquipment
            {
                Id = IdGenerator.New(),
                OrgId = orgId,
                Code = code,
                Name = name,
                Enabled = input.Enabled,
                Remark = remark,
                CommandId = input.CommandId,
                ContentHash = hash,
                Revision = 1,
                CreatedBy = userId,
                CreatedAt = now
            };
            await db.Insertable(row).ExecuteCommandAsync();
            return new() { Id = row.Id, Revision = 1, Replayed = false };
        }

        var current = await db.Queryable<EamEquipment>().Where(x => x.OrgId == orgId && x.Id == input.Id.Value).FirstAsync()
            ?? throw new UserFriendlyException("设备不存在。");
        if (await db.Queryable<EamEquipment>().AnyAsync(x => x.OrgId == orgId && x.Code == code && x.Id != current.Id))
            throw new UserFriendlyException("设备编码已存在。");
        var affected = await db.Updateable<EamEquipment>().SetColumns(x => new EamEquipment
        {
            Code = code,
            Name = name,
            Enabled = input.Enabled,
            Remark = remark,
            CommandId = input.CommandId,
            ContentHash = hash,
            Revision = x.Revision + 1,
            UpdatedBy = userId,
            UpdatedAt = now
        }).Where(x => x.OrgId == orgId && x.Id == current.Id && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (affected != 1) throw new UserFriendlyException("设备已被修改，请刷新后重试。");
        return new() { Id = current.Id, Revision = input.ExpectedRevision + 1, Replayed = false };
    }

    public async Task<PageResult<EamInspectionDto>> GetInspectionsAsync(Guid orgId, EamInspectionQuery input)
    {
        RequireOrg(orgId);
        var pageIndex = input.PageIndex < 1 ? 1 : input.PageIndex;
        var pageSize = input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000);
        if (input.InspectedFrom.HasValue && input.InspectedTo.HasValue && input.InspectedFrom.Value > input.InspectedTo.Value)
            throw new UserFriendlyException("点检日期范围不正确。");
        if (!string.IsNullOrEmpty(input.Result) && !EamInspectionResults.All.Contains(input.Result))
            throw new UserFriendlyException("点检结果不正确。");
        RefAsync<int> total = 0;
        var rows = await db.Queryable<EamInspection>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.EquipmentId.HasValue, x => x.EquipmentId == input.EquipmentId!.Value)
            .WhereIF(!string.IsNullOrEmpty(input.Result), x => x.Result == input.Result)
            .WhereIF(input.InspectedFrom.HasValue, x => x.InspectedAt >= input.InspectedFrom!.Value)
            .WhereIF(input.InspectedTo.HasValue, x => x.InspectedAt <= input.InspectedTo!.Value)
            .OrderByDescending(x => x.InspectedAt)
            .OrderByDescending(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        var names = await LoadNamesAsync(orgId, rows.Select(x => x.CreatedBy).Distinct().ToList());
        var items = rows.Select(row => MapInspection(row, names)).ToList();
        return new(items, total.Value, pageIndex, pageSize);
    }

    public async Task<EamInspectionDto?> GetInspectionAsync(Guid orgId, Guid id)
    {
        RequireOrg(orgId);
        var row = await db.Queryable<EamInspection>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (row == null) return null;
        return MapInspection(row, await LoadNamesAsync(orgId, [row.CreatedBy]));
    }

    public async Task<EamInspectionDto> SaveInspectionAsync(Guid orgId, Guid userId, SaveInspectionInput input)
    {
        RequireOrg(orgId);
        if (userId == Guid.Empty) throw new UnauthorizedAccessException();
        if (input.InspectedAt == default) throw new UserFriendlyException("点检时间不能为空。");
        if (!EamInspectionResults.All.Contains(input.Result)) throw new UserFriendlyException("点检结果不正确。");
        var abnormalRemark = Optional(input.AbnormalRemark, "异常备注过长。");
        await RequireEmployeeAsync(orgId, userId);
        var equipment = await db.Queryable<EamEquipment>()
            .Where(x => x.OrgId == orgId && x.Id == input.EquipmentId).FirstAsync()
            ?? throw new UserFriendlyException("设备不存在。");
        var now = DateTime.UtcNow;
        if (!input.Id.HasValue)
        {
            if (input.ExpectedRevision != 0) throw new UserFriendlyException("点检记录已被修改，请刷新后重试。");
            var row = new EamInspection
            {
                Id = IdGenerator.New(),
                OrgId = orgId,
                EquipmentId = equipment.Id,
                EquipmentCode = equipment.Code,
                EquipmentName = equipment.Name,
                InspectedAt = input.InspectedAt,
                Result = input.Result,
                AbnormalRemark = abnormalRemark,
                Revision = 0,
                CreatedBy = userId,
                CreatedAt = now
            };
            await db.Insertable(row).ExecuteCommandAsync();
            return MapInspection(row, await LoadNamesAsync(orgId, [userId]));
        }

        var current = await db.Queryable<EamInspection>().Where(x => x.OrgId == orgId && x.Id == input.Id.Value).FirstAsync()
            ?? throw new UserFriendlyException("点检记录不存在。");
        if (current.EquipmentId != equipment.Id) throw new UserFriendlyException("设备不能修改。");
        var affected = await db.Updateable<EamInspection>().SetColumns(x => new EamInspection
        {
            InspectedAt = input.InspectedAt,
            Result = input.Result,
            AbnormalRemark = abnormalRemark,
            Revision = x.Revision + 1,
            UpdatedBy = userId,
            UpdatedAt = now
        }).Where(x => x.OrgId == orgId && x.Id == current.Id && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (affected != 1) throw new UserFriendlyException("点检记录已被修改，请刷新后重试。");
        current.InspectedAt = input.InspectedAt;
        current.Result = input.Result;
        current.AbnormalRemark = abnormalRemark;
        current.Revision = input.ExpectedRevision + 1;
        current.UpdatedBy = userId;
        current.UpdatedAt = now;
        return MapInspection(current, await LoadNamesAsync(orgId, [current.CreatedBy]));
    }

    public async Task<PageResult<EamRepairDto>> GetRepairsAsync(Guid orgId, EamRepairQuery input)
    {
        RequireOrg(orgId);
        var pageIndex = input.PageIndex < 1 ? 1 : input.PageIndex;
        var pageSize = input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000);
        if (!string.IsNullOrEmpty(input.Status) && !EamRepairStatuses.All.Contains(input.Status))
            throw new UserFriendlyException("维修状态不正确。");
        RefAsync<int> total = 0;
        var rows = await db.Queryable<EamRepair>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.EquipmentId.HasValue, x => x.EquipmentId == input.EquipmentId!.Value)
            .WhereIF(input.Status == EamRepairStatuses.Open, x => x.RepairedAt == null)
            .WhereIF(input.Status == EamRepairStatuses.Repaired, x => x.RepairedAt != null)
            .OrderByDescending(x => x.UpdatedAt)
            .OrderByDescending(x => x.CreatedAt)
            .OrderByDescending(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        var names = await LoadNamesAsync(orgId, rows.Select(x => x.CreatedBy).Distinct().ToList());
        var items = rows.Select(row => MapRepair(row, names)).ToList();
        return new(items, total.Value, pageIndex, pageSize);
    }

    public async Task<EamRepairDto?> GetRepairAsync(Guid orgId, Guid id)
    {
        RequireOrg(orgId);
        var row = await db.Queryable<EamRepair>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (row == null) return null;
        return MapRepair(row, await LoadNamesAsync(orgId, [row.CreatedBy]));
    }

    public async Task<EamRepairDto> SaveRepairAsync(Guid orgId, Guid userId, SaveRepairInput input)
    {
        RequireOrg(orgId);
        if (userId == Guid.Empty) throw new UnauthorizedAccessException();
        var faultDesc = RequireText(input.FaultDesc, "故障描述不能为空。", "故障描述过长。", 2000);
        var result = Optional(input.Result, "维修结果过长。");
        await RequireEmployeeAsync(orgId, userId);
        var equipment = await db.Queryable<EamEquipment>()
            .Where(x => x.OrgId == orgId && x.Id == input.EquipmentId).FirstAsync()
            ?? throw new UserFriendlyException("设备不存在。");
        var now = DateTime.UtcNow;
        if (!input.Id.HasValue)
        {
            if (input.ExpectedRevision != 0) throw new UserFriendlyException("维修记录已被修改，请刷新后重试。");
            var row = new EamRepair
            {
                Id = IdGenerator.New(),
                OrgId = orgId,
                EquipmentId = equipment.Id,
                EquipmentCode = equipment.Code,
                EquipmentName = equipment.Name,
                FaultDesc = faultDesc,
                RepairedAt = input.RepairedAt,
                Result = result,
                Revision = 0,
                CreatedBy = userId,
                CreatedAt = now
            };
            await db.Insertable(row).ExecuteCommandAsync();
            return MapRepair(row, await LoadNamesAsync(orgId, [userId]));
        }

        var current = await db.Queryable<EamRepair>().Where(x => x.OrgId == orgId && x.Id == input.Id.Value).FirstAsync()
            ?? throw new UserFriendlyException("维修记录不存在。");
        if (current.EquipmentId != equipment.Id) throw new UserFriendlyException("设备不能修改。");
        var affected = await db.Updateable<EamRepair>().SetColumns(x => new EamRepair
        {
            FaultDesc = faultDesc,
            RepairedAt = input.RepairedAt,
            Result = result,
            Revision = x.Revision + 1,
            UpdatedBy = userId,
            UpdatedAt = now
        }).Where(x => x.OrgId == orgId && x.Id == current.Id && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (affected != 1) throw new UserFriendlyException("维修记录已被修改，请刷新后重试。");
        current.FaultDesc = faultDesc;
        current.RepairedAt = input.RepairedAt;
        current.Result = result;
        current.Revision = input.ExpectedRevision + 1;
        current.UpdatedBy = userId;
        current.UpdatedAt = now;
        return MapRepair(current, await LoadNamesAsync(orgId, [current.CreatedBy]));
    }

    private static EamEquipmentDto MapEquipment(EamEquipment row, Dictionary<Guid, string> names) => new()
    {
        Id = row.Id,
        Code = row.Code,
        Name = row.Name,
        Enabled = row.Enabled,
        Remark = row.Remark,
        Revision = row.Revision,
        CreatedBy = row.CreatedBy,
        CreatedByName = names.GetValueOrDefault(row.CreatedBy),
        CreatedAt = row.CreatedAt,
        UpdatedAt = row.UpdatedAt
    };

    private static EamInspectionDto MapInspection(EamInspection row, Dictionary<Guid, string> names) => new()
    {
        Id = row.Id,
        EquipmentId = row.EquipmentId,
        EquipmentCode = row.EquipmentCode,
        EquipmentName = row.EquipmentName,
        InspectedAt = row.InspectedAt,
        Result = row.Result,
        AbnormalRemark = row.AbnormalRemark,
        Revision = row.Revision,
        CreatedBy = row.CreatedBy,
        CreatedByName = names.GetValueOrDefault(row.CreatedBy),
        CreatedAt = row.CreatedAt,
        UpdatedAt = row.UpdatedAt
    };

    private static EamRepairDto MapRepair(EamRepair row, Dictionary<Guid, string> names) => new()
    {
        Id = row.Id,
        EquipmentId = row.EquipmentId,
        EquipmentCode = row.EquipmentCode,
        EquipmentName = row.EquipmentName,
        Status = row.RepairedAt.HasValue ? EamRepairStatuses.Repaired : EamRepairStatuses.Open,
        FaultDesc = row.FaultDesc,
        RepairedAt = row.RepairedAt,
        Result = row.Result,
        Revision = row.Revision,
        CreatedBy = row.CreatedBy,
        CreatedByName = names.GetValueOrDefault(row.CreatedBy),
        CreatedAt = row.CreatedAt,
        UpdatedAt = row.UpdatedAt
    };

    private async Task RequireEmployeeAsync(Guid orgId, Guid userId)
    {
        if (!await db.Queryable<SEmployee>().AnyAsync(x => x.OrgId == orgId && x.UserId == userId && x.State == 1))
            throw new UserFriendlyException("你不是当前组织的在职员工。");
    }

    private async Task<Dictionary<Guid, string>> LoadNamesAsync(Guid orgId, List<Guid> userIds)
    {
        if (userIds.Count == 0) return [];
        var employees = await db.Queryable<SEmployee>().Where(x => x.OrgId == orgId && userIds.Contains(x.UserId))
            .Select(x => new { x.UserId, x.Name }).ToListAsync();
        return employees.GroupBy(x => x.UserId).ToDictionary(x => x.Key, x => x.First().Name);
    }

    private static string Hash(string action, string code, string name, bool enabled, string? remark)
    {
        var body = string.Join('\n', action, code, name, enabled ? "1" : "0", remark ?? "");
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(body))).ToLowerInvariant();
    }

    private static string RequireText(string? value, string emptyMessage, string lengthMessage, int maxLength)
    {
        var text = value?.Trim() ?? "";
        if (text.Length == 0) throw new UserFriendlyException(emptyMessage);
        if (text.Length > maxLength) throw new UserFriendlyException(lengthMessage);
        return text;
    }

    private static string? Optional(string? value, string lengthMessage)
    {
        var text = value?.Trim();
        if (string.IsNullOrEmpty(text)) return null;
        if (text.Length > 500) throw new UserFriendlyException(lengthMessage);
        return text;
    }

    private static void RequireOrg(Guid orgId)
    {
        if (orgId == Guid.Empty) throw new UnauthorizedAccessException();
    }
}
