using Hui.Core;
using Hui.Core.Identifiers;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Npgsql;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA.Admin;

public sealed class OaSealAdminService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<PageResult<OaSealAdminDto>> GetSealsAsync(Guid orgId, OaSealAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var items = await db.Queryable<OaSeal, SEmployee>((seal, keeper) =>
                new object[] { JoinType.Left, seal.KeeperEmployeeId == keeper.Id })
            .Where((seal, keeper) => seal.OrgId == orgId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword),
                (seal, keeper) => seal.Code.Contains(keyword!) || seal.Name.Contains(keyword!))
            .WhereIF(input.Enabled.HasValue, (seal, keeper) => seal.Enabled == input.Enabled)
            .OrderBy((seal, keeper) => seal.Code)
            .Select((seal, keeper) => new OaSealAdminDto
            {
                Id = seal.Id,
                Code = seal.Code,
                Name = seal.Name,
                KeeperEmployeeId = seal.KeeperEmployeeId,
                KeeperName = keeper.Name,
                Enabled = seal.Enabled,
                Revision = seal.Revision,
                CreatedAt = seal.CreatedAt,
                UpdatedAt = seal.UpdatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveSealAsync(Guid orgId, Guid userId, SaveOaSealInput input)
    {
        var code = input.Code.Trim().ToUpperInvariant();
        var name = input.Name.Trim();
        if (string.IsNullOrWhiteSpace(code)) throw new UserFriendlyException("印章编码不能为空。");
        if (string.IsNullOrWhiteSpace(name)) throw new UserFriendlyException("印章名称不能为空。");
        if (!await db.Queryable<SEmployee>()
                .AnyAsync(x => x.Id == input.KeeperEmployeeId && x.OrgId == orgId && x.State == 1))
            throw new UserFriendlyException("保管人必须是当前组织有效员工。");

        var duplicate = await db.Queryable<OaSeal>()
            .AnyAsync(x => x.OrgId == orgId && x.Code == code && (!input.Id.HasValue || x.Id != input.Id.Value));
        if (duplicate) throw new UserFriendlyException("印章编码已存在。");

        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            var changed = await db.Updateable<OaSeal>()
                .SetColumns(x => new OaSeal
                {
                    Code = code,
                    Name = name,
                    KeeperEmployeeId = input.KeeperEmployeeId,
                    Enabled = input.Enabled,
                    Revision = x.Revision + 1,
                    UpdatedBy = userId,
                    UpdatedAt = now
                })
                .Where(x => x.Id == input.Id.Value && x.OrgId == orgId && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("印章不存在或版本已变化。");
            return input.Id.Value;
        }

        var id = IdGenerator.New();
        await db.Insertable(new OaSeal
        {
            Id = id,
            OrgId = orgId,
            Code = code,
            Name = name,
            KeeperEmployeeId = input.KeeperEmployeeId,
            Enabled = input.Enabled,
            CreatedBy = userId,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<PageResult<OaSealRequestAdminDto>> GetRequestsAsync(Guid orgId, OaSealRequestAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var executionStatus = input.ExecutionStatus?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var items = await BuildRequestQuery(orgId, input, keyword, executionStatus)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillUsedByNamesAsync(items);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaSealRequestAdminDto?> GetRequestAsync(Guid orgId, Guid id)
    {
        var item = await BuildRequestQuery(orgId, new OaSealRequestAdminQuery(), null, null)
            .MergeTable()
            .Where(x => x.Id == id)
            .FirstAsync();
        if (item != null) await FillUsedByNamesAsync([item]);
        return item;
    }

    private async Task FillUsedByNamesAsync(IReadOnlyList<OaSealRequestAdminDto> items)
    {
        var userIds = items.Where(x => x.UsedBy.HasValue).Select(x => x.UsedBy!.Value).Distinct().ToArray();
        if (userIds.Length == 0) return;
        var users = await db.Queryable<SUser>().LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => userIds.Contains(user.Id))
            .Select((user, info) => new { user.Id, info.Name, info.Nickname, user.LoginName, user.Account }).ToListAsync();
        var names = users.ToDictionary(x => x.Id, x => UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account));
        foreach (var item in items)
            item.UsedByName = item.UsedBy.HasValue ? names.GetValueOrDefault(item.UsedBy.Value) : null;
    }

    public async Task ExecuteAsync(Guid orgId, Guid userId, Guid id, ExecuteOaSealRequestInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("执行命令ID不能为空。");
        if (input.Copies <= 0) throw new UserFriendlyException("实际用印份数必须大于零。");

        var request = await db.Queryable<OaSealRequest>()
            .Where(x => x.Id == id && x.OrgId == orgId)
            .FirstAsync() ?? throw new UserFriendlyException("用印申请不存在。");
        if (request.ExecutionStatus == "EXECUTED" && request.ExecuteCommandId == input.CommandId) return;
        if (request.Status != OaRequestStatuses.Approved) throw new UserFriendlyException("只有审批通过的用印申请可以执行。");
        if (request.ExecutionStatus != "PENDING") throw new UserFriendlyException("当前用印申请已经执行或不可执行。");
        if (input.Copies > request.Copies) throw new UserFriendlyException("实际用印份数不能超过审批申请份数。");
        if (!await db.Queryable<OaSeal>().AnyAsync(x => x.Id == request.SealId && x.OrgId == orgId && x.Enabled))
            throw new UserFriendlyException("申请对应印章不存在或已停用。");
        if (await db.Queryable<OaSealRequest>().AnyAsync(x =>
                x.OrgId == orgId && x.Id != id && x.ExecuteCommandId == input.CommandId))
            throw new UserFriendlyException("执行命令ID已用于其他申请。");

        var now = DateTime.UtcNow;
        int changed;
        try
        {
            changed = await db.Updateable<OaSealRequest>()
                .SetColumns(x => new OaSealRequest
                {
                    ExecutionStatus = "EXECUTED",
                    ActualCopies = input.Copies,
                    UsedBy = userId,
                    UsedAt = now,
                    ExecuteCommandId = input.CommandId,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.OrgId == orgId && x.Status == OaRequestStatuses.Approved &&
                            x.ExecutionStatus == "PENDING" && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
        }
        catch (PostgresException error) when (error.SqlState == PostgresErrorCodes.UniqueViolation &&
                                             error.ConstraintName == "uk_oa_seal_request_execute_command")
        {
            // 并发跨申请执行可能同时通过前置检查，最终由唯一索引裁决。
            throw new UserFriendlyException("执行命令ID已用于其他申请。");
        }
        if (changed > 0) return;

        var current = await db.Queryable<OaSealRequest>()
            .Where(x => x.Id == id && x.OrgId == orgId)
            .FirstAsync();
        if (current?.ExecutionStatus == "EXECUTED" && current.ExecuteCommandId == input.CommandId) return;
        throw new UserFriendlyException("用印申请版本已变化，请刷新后重试。");
    }

    private ISugarQueryable<OaSealRequestAdminDto> BuildRequestQuery(
        Guid orgId,
        OaSealRequestAdminQuery input,
        string? keyword,
        string? executionStatus) =>
        db.Queryable<OaSealRequest, OaSeal, SEmployee>((request, seal, employee) => new object[]
            {
                JoinType.Inner, request.SealId == seal.Id,
                JoinType.Inner, request.EmployeeId == employee.Id
            })
            .Where((request, seal, employee) => request.OrgId == orgId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword),
                (request, seal, employee) => request.RequestNo.Contains(keyword!) ||
                                             request.DocumentTitle.Contains(keyword!) ||
                                             employee.Name.Contains(keyword!))
            .WhereIF(input.Status.HasValue, (request, seal, employee) => request.Status == input.Status)
            .WhereIF(input.SealId.HasValue, (request, seal, employee) => request.SealId == input.SealId)
            .WhereIF(!string.IsNullOrWhiteSpace(executionStatus),
                (request, seal, employee) => request.ExecutionStatus == executionStatus)
            .OrderBy((request, seal, employee) => request.CreatedAt, OrderByType.Desc)
            .Select((request, seal, employee) => new OaSealRequestAdminDto
            {
                Id = request.Id,
                RequestNo = request.RequestNo,
                ApplicantUserId = request.ApplicantUserId,
                EmployeeId = request.EmployeeId,
                ApplicantName = employee.Name,
                DepartmentId = request.DepartmentId,
                SealId = request.SealId,
                SealCode = seal.Code,
                SealName = seal.Name,
                DocumentTitle = request.DocumentTitle,
                Copies = request.Copies,
                Purpose = request.Purpose,
                Status = request.Status,
                ExecutionStatus = request.ExecutionStatus,
                WorkflowInstanceId = request.WorkflowInstanceId,
                SubmittedAt = request.SubmittedAt,
                ApprovedAt = request.ApprovedAt,
                CanceledAt = request.CanceledAt,
                UsedAt = request.UsedAt,
                UsedBy = request.UsedBy,
                ActualCopies = request.ActualCopies,
                Revision = request.Revision,
                CreatedAt = request.CreatedAt
            });
}
