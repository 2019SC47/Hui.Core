using Hui.Core.Identifiers;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA.Admin;

public sealed class OaSupplyAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<OaSupplyAdminDto>> GetSuppliesAsync(Guid orgId, OaSupplyAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<OaSupply>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled)
            .OrderBy(x => x.Code)
            .Select(x => new OaSupplyAdminDto
            {
                Id = x.Id,
                Code = x.Code,
                Name = x.Name,
                Unit = x.Unit,
                BalanceQty = x.BalanceQty,
                Enabled = x.Enabled,
                Revision = x.Revision,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveSupplyAsync(Guid orgId, Guid userId, SaveOaSupplyInput input)
    {
        var code = input.Code.Trim().ToUpperInvariant();
        var name = input.Name.Trim();
        var unit = input.Unit.Trim();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(unit))
            throw new UserFriendlyException("办公用品编码、名称和单位不能为空。");
        if (await db.Queryable<OaSupply>().AnyAsync(x =>
                x.OrgId == orgId && x.Code == code && (!input.Id.HasValue || x.Id != input.Id.Value)))
            throw new UserFriendlyException("办公用品编码已存在。");

        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            var changed = await db.Updateable<OaSupply>()
                .SetColumns(x => new OaSupply
                {
                    Code = code,
                    Name = name,
                    Unit = unit,
                    Enabled = input.Enabled,
                    Revision = x.Revision + 1,
                    UpdatedBy = userId,
                    UpdatedAt = now
                })
                .Where(x => x.Id == input.Id.Value && x.OrgId == orgId && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("办公用品不存在或版本已变化。");
            return input.Id.Value;
        }

        var id = IdGenerator.New();
        await db.Insertable(new OaSupply
        {
            Id = id,
            OrgId = orgId,
            Code = code,
            Name = name,
            Unit = unit,
            Enabled = input.Enabled,
            CreatedBy = userId,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task ReceiveAsync(Guid orgId, Guid userId, Guid id, ReceiveOaSupplyInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("入库命令ID不能为空。");
        if (input.Quantity <= 0) throw new UserFriendlyException("入库数量必须大于零。");
        await unitOfWork.BeginAsync();
        try
        {
            var supply = await db.Queryable<OaSupply>()
                .Where(x => x.Id == id && x.OrgId == orgId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("办公用品不存在。");
            if (await db.Queryable<OaSupplyFlow>().AnyAsync(x =>
                    x.OrgId == orgId && x.CommandId == input.CommandId && x.Direction == "IN" && x.SupplyId == id))
            {
                await unitOfWork.CommitAsync();
                return;
            }
            if (!supply.Enabled) throw new UserFriendlyException("已停用办公用品不能补库存。");
            if (supply.Revision != input.ExpectedRevision) throw new UserFriendlyException("办公用品版本已变化，请刷新后重试。");

            var now = DateTime.UtcNow;
            supply.BalanceQty += input.Quantity;
            supply.Revision++;
            supply.UpdatedBy = userId;
            supply.UpdatedAt = now;
            await db.Updateable(supply)
                .UpdateColumns(x => new { x.BalanceQty, x.Revision, x.UpdatedBy, x.UpdatedAt })
                .ExecuteCommandAsync();
            await db.Insertable(new OaSupplyFlow
            {
                Id = IdGenerator.New(),
                OrgId = orgId,
                SupplyId = id,
                Direction = "IN",
                Quantity = input.Quantity,
                BalanceAfter = supply.BalanceQty,
                CommandId = input.CommandId,
                OperatorUserId = userId,
                OccurredAt = now
            }).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<OaSupplyRequestAdminDto>> GetRequestsAsync(Guid orgId, OaSupplyRequestAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var executionStatus = input.ExecutionStatus?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<OaSupplyRequest, SEmployee>((request, employee) =>
                new object[] { JoinType.Inner, request.EmployeeId == employee.Id })
            .Where((request, employee) => request.OrgId == orgId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword),
                (request, employee) => request.RequestNo.Contains(keyword!) || employee.Name.Contains(keyword!) || request.Purpose.Contains(keyword!))
            .WhereIF(input.Status.HasValue, (request, employee) => request.Status == input.Status)
            .WhereIF(!string.IsNullOrWhiteSpace(executionStatus),
                (request, employee) => request.ExecutionStatus == executionStatus)
            .OrderBy((request, employee) => request.CreatedAt, OrderByType.Desc)
            .Select((request, employee) => new OaSupplyRequestAdminDto
            {
                Id = request.Id,
                RequestNo = request.RequestNo,
                ApplicantUserId = request.ApplicantUserId,
                EmployeeId = request.EmployeeId,
                ApplicantName = employee.Name,
                DepartmentId = request.DepartmentId,
                Purpose = request.Purpose,
                Status = request.Status,
                ExecutionStatus = request.ExecutionStatus,
                WorkflowInstanceId = request.WorkflowInstanceId,
                SubmittedAt = request.SubmittedAt,
                ApprovedAt = request.ApprovedAt,
                CanceledAt = request.CanceledAt,
                IssuedAt = request.IssuedAt,
                IssuedBy = request.IssuedBy,
                Revision = request.Revision,
                CreatedAt = request.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaSupplyRequestAdminDto?> GetRequestAsync(Guid orgId, Guid id)
    {
        var dto = await db.Queryable<OaSupplyRequest, SEmployee>((request, employee) =>
                new object[] { JoinType.Inner, request.EmployeeId == employee.Id })
            .Where((request, employee) => request.Id == id && request.OrgId == orgId)
            .Select((request, employee) => new OaSupplyRequestAdminDto
            {
                Id = request.Id,
                RequestNo = request.RequestNo,
                ApplicantUserId = request.ApplicantUserId,
                EmployeeId = request.EmployeeId,
                ApplicantName = employee.Name,
                DepartmentId = request.DepartmentId,
                Purpose = request.Purpose,
                Status = request.Status,
                ExecutionStatus = request.ExecutionStatus,
                WorkflowInstanceId = request.WorkflowInstanceId,
                SubmittedAt = request.SubmittedAt,
                ApprovedAt = request.ApprovedAt,
                CanceledAt = request.CanceledAt,
                IssuedAt = request.IssuedAt,
                IssuedBy = request.IssuedBy,
                Revision = request.Revision,
                CreatedAt = request.CreatedAt
            }).FirstAsync();
        if (dto == null) return null;
        dto.Items = await LoadItemsAsync(id);
        return dto;
    }

    public async Task IssueAsync(Guid orgId, Guid userId, Guid id, IssueOaSupplyRequestInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("发放命令ID不能为空。");
        if (input.Items.Count is 0 or > 200 || input.Items.Any(x => x.Quantity <= 0))
            throw new UserFriendlyException("实际发放明细不能为空且数量必须大于零。");
        if (input.Items.Select(x => x.RequestItemId).Distinct().Count() != input.Items.Count)
            throw new UserFriendlyException("实际发放明细不能重复。");

        await unitOfWork.BeginAsync();
        try
        {
            var request = await db.Queryable<OaSupplyRequest>()
                .Where(x => x.Id == id && x.OrgId == orgId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("领用申请不存在。");
            if (request.ExecutionStatus == "ISSUED" && request.IssueCommandId == input.CommandId)
            {
                await unitOfWork.CommitAsync();
                return;
            }
            if (request.Status != OaRequestStatuses.Approved || request.ExecutionStatus != "PENDING")
                throw new UserFriendlyException("只有审批通过且未发放的领用申请可以执行。");
            if (request.Revision != input.ExpectedRevision)
                throw new UserFriendlyException("领用申请版本已变化，请刷新后重试。");

            var requestItems = await db.Queryable<OaSupplyRequestItem>()
                .Where(x => x.RequestId == id)
                .OrderBy(x => x.LineNo)
                .ToListAsync();
            if (requestItems.Count != input.Items.Count) throw new UserFriendlyException("实际发放必须覆盖全部申请明细。");
            var actualMap = input.Items.ToDictionary(x => x.RequestItemId, x => x.Quantity);
            foreach (var item in requestItems)
            {
                if (!actualMap.TryGetValue(item.Id, out var quantity) || quantity > item.Quantity)
                    throw new UserFriendlyException("实际发放明细无效或超过审批申请数量。");
            }

            var supplyIds = requestItems.Select(x => x.SupplyId).Distinct().OrderBy(x => x).ToList();
            var supplies = await db.Queryable<OaSupply>()
                .Where(x => x.OrgId == orgId && supplyIds.Contains(x.Id))
                .OrderBy(x => x.Id)
                .TranLock(DbLockType.Wait)
                .ToListAsync();
            if (supplies.Count != supplyIds.Count || supplies.Any(x => !x.Enabled))
                throw new UserFriendlyException("领用申请包含不存在或已停用的办公用品。");

            var supplyMap = supplies.ToDictionary(x => x.Id);
            var now = DateTime.UtcNow;
            var flows = new List<OaSupplyFlow>(requestItems.Count);
            foreach (var item in requestItems)
            {
                var quantity = actualMap[item.Id];
                var supply = supplyMap[item.SupplyId];
                if (supply.BalanceQty < quantity)
                    throw new UserFriendlyException($"办公用品 {supply.Code} {supply.Name} 库存不足。");
                supply.BalanceQty -= quantity;
                supply.Revision++;
                supply.UpdatedBy = userId;
                supply.UpdatedAt = now;
                item.IssuedQuantity = quantity;
                flows.Add(new OaSupplyFlow
                {
                    Id = IdGenerator.New(),
                    OrgId = orgId,
                    SupplyId = supply.Id,
                    RequestItemId = item.Id,
                    Direction = "OUT",
                    Quantity = quantity,
                    BalanceAfter = supply.BalanceQty,
                    CommandId = input.CommandId,
                    OperatorUserId = userId,
                    OccurredAt = now
                });
            }

            await db.Updateable(supplies)
                .UpdateColumns(x => new { x.BalanceQty, x.Revision, x.UpdatedBy, x.UpdatedAt })
                .ExecuteCommandAsync();
            await db.Updateable(requestItems).UpdateColumns(x => x.IssuedQuantity).ExecuteCommandAsync();
            await db.Insertable(flows).ExecuteCommandAsync();
            var changed = await db.Updateable<OaSupplyRequest>()
                .SetColumns(x => new OaSupplyRequest
                {
                    ExecutionStatus = "ISSUED",
                    IssuedBy = userId,
                    IssuedAt = now,
                    IssueCommandId = input.CommandId,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.OrgId == orgId && x.Status == OaRequestStatuses.Approved &&
                            x.ExecutionStatus == "PENDING" && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("领用申请状态已变化，请刷新后重试。");
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<OaSupplyFlowDto>> GetFlowsAsync(Guid orgId, OaSupplyFlowQuery input)
    {
        var direction = input.Direction?.Trim().ToUpperInvariant();
        var supplyId = input.SupplyId.GetValueOrDefault();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<OaSupplyFlow, OaSupply>((flow, supply) =>
                new object[] { JoinType.Inner, flow.SupplyId == supply.Id })
            .Where((flow, supply) => flow.OrgId == orgId)
            .WhereIF(input.SupplyId.HasValue, (flow, supply) => flow.SupplyId == supplyId)
            .WhereIF(!string.IsNullOrWhiteSpace(direction), (flow, supply) => flow.Direction == direction)
            .OrderBy((flow, supply) => flow.OccurredAt, OrderByType.Desc)
            .Select((flow, supply) => new OaSupplyFlowDto
            {
                Id = flow.Id,
                SupplyId = flow.SupplyId,
                SupplyCode = supply.Code,
                SupplyName = supply.Name,
                RequestItemId = flow.RequestItemId,
                Direction = flow.Direction,
                Quantity = flow.Quantity,
                BalanceAfter = flow.BalanceAfter,
                OperatorUserId = flow.OperatorUserId,
                OccurredAt = flow.OccurredAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    private Task<List<OaSupplyRequestItemDto>> LoadItemsAsync(Guid requestId) =>
        db.Queryable<OaSupplyRequestItem, OaSupply>((item, supply) =>
                new object[] { JoinType.Inner, item.SupplyId == supply.Id })
            .Where((item, supply) => item.RequestId == requestId)
            .OrderBy((item, supply) => item.LineNo)
            .Select((item, supply) => new OaSupplyRequestItemDto
            {
                Id = item.Id,
                LineNo = item.LineNo,
                SupplyId = item.SupplyId,
                SupplyCode = supply.Code,
                SupplyName = supply.Name,
                Unit = supply.Unit,
                Quantity = item.Quantity,
                IssuedQuantity = item.IssuedQuantity
            }).ToListAsync();
}
