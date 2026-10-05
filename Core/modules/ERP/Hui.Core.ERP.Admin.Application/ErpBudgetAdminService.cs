using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpBudgetAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<ErpBudgetDto>> GetBudgetsAsync(Guid orgId, ErpBudgetQuery input)
    {
        var status = NormalizeOptional(input.Status);
        var projectId = input.ProjectId.GetValueOrDefault();
        var year = input.Year.GetValueOrDefault();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpBudget>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.ProjectId.HasValue, x => x.ProjectId == projectId)
            .WhereIF(input.Year.HasValue, x => x.Year == year)
            .WhereIF(status != null, x => x.Status == status)
            .OrderBy(x => x.Year, OrderByType.Desc)
            .OrderBy(x => x.VersionNo, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);

        var result = rows.Select(MapBudget).ToList();
        await FillBudgetSummaryAsync(result, rows);
        return new(result, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ErpBudgetDto?> GetBudgetAsync(Guid orgId, Guid id)
    {
        var budget = await db.Queryable<ErpBudget>().Where(x => x.Id == id && x.OrgId == orgId).FirstAsync();
        if (budget == null) return null;
        var dto = MapBudget(budget);
        if (budget.ProjectId.HasValue)
        {
            var project = await db.Queryable<ErpProject>()
                .Where(x => x.Id == budget.ProjectId.Value && x.OrgId == orgId)
                .Select(x => new { x.ProjectNo, x.Name })
                .FirstAsync();
            if (project != null)
            {
                dto.ProjectNo = project.ProjectNo;
                dto.ProjectName = project.Name;
            }
        }
        dto.Lines = await db.Queryable<ErpBudgetLine>()
            .Where(x => x.BudgetId == id)
            .OrderBy(x => x.LineNo)
            .Select(x => new ErpBudgetLineDto
            {
                Id = x.Id,
                LineNo = x.LineNo,
                SubjectCode = x.SubjectCode,
                Period = x.Period,
                ApprovedAmount = x.ApprovedAmount,
                ReservedAmount = x.ReservedAmount,
                ExecutedAmount = x.ExecutedAmount,
                Revision = x.Revision
            }).ToListAsync();
        dto.ApprovedAmount = dto.Lines.Sum(x => x.ApprovedAmount);
        dto.ReservedAmount = dto.Lines.Sum(x => x.ReservedAmount);
        dto.ExecutedAmount = dto.Lines.Sum(x => x.ExecutedAmount);
        return dto;
    }

    public async Task<Guid> SaveBudgetAsync(Guid orgId, Guid userId, SaveErpBudgetInput input)
    {
        if (input.Year is < 2000 or > 2100) throw new UserFriendlyException("预算年度必须在 2000 到 2100 之间。");
        var lines = NormalizeLines(input.Lines);
        var currencyCode = input.CurrencyCode.Trim().ToUpperInvariant();
        if (currencyCode.Length != 3 || !await db.Queryable<ErpCurrency>().AnyAsync(x => x.Code == currencyCode && x.Enabled))
            throw new UserFriendlyException("币种不存在或已停用。");
        if (input.ProjectId.HasValue && !await db.Queryable<ErpProject>().AnyAsync(x => x.Id == input.ProjectId.Value && x.OrgId == orgId && x.Enabled))
            throw new UserFriendlyException("项目不存在、不属于当前组织或已停用。");

        var now = DateTime.UtcNow;
        var id = input.Id ?? IdGenerator.New();
        await unitOfWork.BeginAsync();
        try
        {
            if (input.Id.HasValue)
            {
                var current = await LockBudgetAsync(orgId, id);
                if (current.Status != "DRAFT") throw new UserFriendlyException("只有草稿预算可以修改。");
                if (current.Revision != input.ExpectedRevision) throw new UserFriendlyException("预算已被其他操作更新，请刷新后重试。");
                if (current.ProjectId != input.ProjectId || current.Year != input.Year)
                    throw new UserFriendlyException("预算所属项目和年度创建后不能修改，请新建预算版本。");
                if (await db.Queryable<ErpBudgetCommitment, ErpBudgetLine>((commitment, line) =>
                        new object[] { JoinType.Inner, commitment.BudgetLineId == line.Id })
                    .Where((commitment, line) => line.BudgetId == id)
                    .AnyAsync())
                    throw new UserFriendlyException("预算已存在业务占用，不能重写额度行。");

                var changed = await db.Updateable<ErpBudget>()
                    .SetColumns(x => new ErpBudget
                    {
                        CurrencyCode = currencyCode,
                        DocumentDate = input.DocumentDate.Date,
                        Revision = x.Revision + 1,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id && x.OrgId == orgId && x.Status == "DRAFT" && x.Revision == input.ExpectedRevision)
                    .ExecuteCommandAsync();
                if (changed != 1) throw new UserFriendlyException("预算已被其他操作更新，请刷新后重试。");
                await db.Deleteable<ErpBudgetLine>().Where(x => x.BudgetId == id).ExecuteCommandAsync();
            }
            else
            {
                await LockBudgetScopeAsync(orgId, input.ProjectId, input.Year);
                var versionQuery = db.Queryable<ErpBudget>().Where(x => x.OrgId == orgId && x.Year == input.Year);
                versionQuery = input.ProjectId.HasValue
                    ? versionQuery.Where(x => x.ProjectId == input.ProjectId.Value)
                    : versionQuery.Where(x => x.ProjectId == null);
                var maxVersion = await versionQuery.AnyAsync() ? await versionQuery.MaxAsync(x => x.VersionNo) : 0;
                await db.Insertable(new ErpBudget
                {
                    Id = id,
                    OrgId = orgId,
                    DocumentNo = $"BUD{input.Year}{id.ToString("N")[20..]}",
                    DocumentDate = input.DocumentDate.Date,
                    ProjectId = input.ProjectId,
                    Year = input.Year,
                    VersionNo = maxVersion + 1,
                    CurrencyCode = currencyCode,
                    Status = "DRAFT",
                    CreatedBy = userId,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }

            await db.Insertable(lines.Select((line, index) => new ErpBudgetLine
            {
                Id = IdGenerator.New(),
                BudgetId = id,
                LineNo = index + 1,
                SubjectCode = line.SubjectCode,
                Period = line.Period,
                ApprovedAmount = line.ApprovedAmount
            }).ToList()).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task PublishBudgetAsync(Guid orgId, Guid id, ChangeErpBudgetStatusInput input)
    {
        await unitOfWork.BeginAsync();
        try
        {
            var budget = await LockBudgetAsync(orgId, id);
            if (budget.Status != "DRAFT") throw new UserFriendlyException("只有草稿预算可以发布。");
            if (budget.Revision != input.ExpectedRevision) throw new UserFriendlyException("预算已被其他操作更新，请刷新后重试。");
            if (!await db.Queryable<ErpBudgetLine>().AnyAsync(x => x.BudgetId == id))
                throw new UserFriendlyException("预算至少需要一条额度行。");
            var changed = await db.Updateable<ErpBudget>()
                .SetColumns(x => new ErpBudget
                {
                    Status = "PUBLISHED",
                    Revision = x.Revision + 1,
                    PublishedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                })
                .Where(x => x.Id == id && x.OrgId == orgId && x.Status == "DRAFT" && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("预算已被其他操作更新，请刷新后重试。");
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task CloseBudgetAsync(Guid orgId, Guid id, ChangeErpBudgetStatusInput input)
    {
        await unitOfWork.BeginAsync();
        try
        {
            var budget = await LockBudgetAsync(orgId, id);
            if (budget.Status != "PUBLISHED") throw new UserFriendlyException("只有已发布预算可以关闭。");
            if (budget.Revision != input.ExpectedRevision) throw new UserFriendlyException("预算已被其他操作更新，请刷新后重试。");
            var lineIds = await db.Queryable<ErpBudgetLine>().Where(x => x.BudgetId == id).Select(x => x.Id).ToListAsync();
            if (lineIds.Count > 0 && await db.Queryable<ErpBudgetCommitment>().AnyAsync(x => lineIds.Contains(x.BudgetLineId) && x.Status == "HELD"))
                throw new UserFriendlyException("预算仍有未结清占用，不能关闭。");
            var changed = await db.Updateable<ErpBudget>()
                .SetColumns(x => new ErpBudget { Status = "CLOSED", Revision = x.Revision + 1, ClosedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow })
                .Where(x => x.Id == id && x.OrgId == orgId && x.Status == "PUBLISHED" && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("预算已被其他操作更新，请刷新后重试。");
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<Guid> ReserveAsync(Guid orgId, Guid userId, Guid lineId, ReserveErpBudgetInput input)
    {
        if (input.Amount <= 0) throw new UserFriendlyException("预算占用金额必须大于零。");
        var bizType = RequireCode(input.BizType, 32, "业务类型不能为空。");
        if (input.CommandId == Guid.Empty || input.BizItemId == Guid.Empty) throw new UserFriendlyException("commandId 和 bizItemId 不能为空。");
        await unitOfWork.BeginAsync();
        try
        {
            var replay = await FindFlowAsync(orgId, lineId, input.CommandId, "RESERVE");
            if (replay?.CommitmentId != null)
            {
                await unitOfWork.CommitAsync();
                return replay.CommitmentId.Value;
            }
            var line = await LockLineAsync(orgId, lineId);
            replay = await FindFlowAsync(orgId, lineId, input.CommandId, "RESERVE");
            if (replay?.CommitmentId != null)
            {
                var replayCommitment = await db.Queryable<ErpBudgetCommitment>()
                    .Where(x => x.Id == replay.CommitmentId.Value && x.OrgId == orgId)
                    .FirstAsync();
                if (replay.Amount != input.Amount || replayCommitment == null || replayCommitment.BizType != bizType || replayCommitment.BizItemId != input.BizItemId)
                    throw new UserFriendlyException("commandId 已用于不同的预算占用请求。");
                await unitOfWork.CommitAsync();
                return replay.CommitmentId.Value;
            }
            if (line.Budget.Status != "PUBLISHED") throw new UserFriendlyException("只有已发布预算可以占用。");
            if (await db.Queryable<ErpBudgetCommitment>().AnyAsync(x => x.BudgetLineId == lineId && x.BizType == bizType && x.BizItemId == input.BizItemId))
                throw new UserFriendlyException("该业务项已经存在预算占用。");
            var changed = await db.Updateable<ErpBudgetLine>()
                .SetColumns(x => new ErpBudgetLine { ReservedAmount = x.ReservedAmount + input.Amount, Revision = x.Revision + 1 })
                .Where(x => x.Id == lineId && x.ApprovedAmount - x.ReservedAmount - x.ExecutedAmount >= input.Amount)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("预算可用额度不足。");
            var commitmentId = IdGenerator.New();
            var now = DateTime.UtcNow;
            await db.Insertable(new ErpBudgetCommitment
            {
                Id = commitmentId, OrgId = orgId, BudgetLineId = lineId, BizType = bizType, BizItemId = input.BizItemId,
                Amount = input.Amount, Status = "HELD", CreatedBy = userId, CreatedAt = now
            }).ExecuteCommandAsync();
            await InsertFlowAsync(orgId, lineId, commitmentId, input.CommandId, "RESERVE", input.Amount, userId, now);
            await unitOfWork.CommitAsync();
            return commitmentId;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public Task ExecuteAsync(Guid orgId, Guid userId, Guid commitmentId, ChangeErpBudgetCommitmentInput input) =>
        ChangeCommitmentAsync(orgId, userId, commitmentId, input, true);

    public Task ReleaseAsync(Guid orgId, Guid userId, Guid commitmentId, ChangeErpBudgetCommitmentInput input) =>
        ChangeCommitmentAsync(orgId, userId, commitmentId, input, false);

    public async Task<PageResult<ErpBudgetCommitmentDto>> GetCommitmentsAsync(Guid orgId, Guid lineId, ErpBudgetCommitmentQuery input)
    {
        await EnsureLineOrgAsync(orgId, lineId);
        var status = NormalizeOptional(input.Status);
        var bizType = NormalizeOptional(input.BizType);
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpBudgetCommitment>()
            .Where(x => x.OrgId == orgId && x.BudgetLineId == lineId)
            .WhereIF(status != null, x => x.Status == status)
            .WhereIF(bizType != null, x => x.BizType == bizType)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ErpBudgetCommitmentDto
            {
                Id = x.Id, BudgetLineId = x.BudgetLineId, BizType = x.BizType, BizItemId = x.BizItemId,
                Amount = x.Amount, ExecutedAmount = x.ExecutedAmount, ReleasedAmount = x.ReleasedAmount,
                Status = x.Status, Revision = x.Revision, CreatedAt = x.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<ErpBudgetFlowDto>> GetFlowsAsync(Guid orgId, Guid lineId, ErpBudgetFlowQuery input)
    {
        await EnsureLineOrgAsync(orgId, lineId);
        var eventType = NormalizeOptional(input.EventType);
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpBudgetFlow>()
            .Where(x => x.OrgId == orgId && x.BudgetLineId == lineId)
            .WhereIF(eventType != null, x => x.EventType == eventType)
            .OrderBy(x => x.OccurredAt, OrderByType.Desc)
            .Select(x => new ErpBudgetFlowDto
            {
                Id = x.Id, BudgetLineId = x.BudgetLineId, CommitmentId = x.CommitmentId, CommandId = x.CommandId,
                EventType = x.EventType, Amount = x.Amount, OperatorUserId = x.OperatorUserId, OccurredAt = x.OccurredAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    private async Task ChangeCommitmentAsync(Guid orgId, Guid userId, Guid commitmentId, ChangeErpBudgetCommitmentInput input, bool execute)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("commandId 不能为空。");
        if (input.Amount <= 0) throw new UserFriendlyException("预算执行或释放金额必须大于零。");
        var eventType = execute ? "EXECUTE" : "RELEASE";
        await unitOfWork.BeginAsync();
        try
        {
            var commitment = await db.Queryable<ErpBudgetCommitment>()
                .Where(x => x.Id == commitmentId && x.OrgId == orgId)
                .FirstAsync() ?? throw new UserFriendlyException("预算占用不存在。");
            var replay = await FindFlowAsync(orgId, commitment.BudgetLineId, input.CommandId, eventType);
            if (replay != null)
            {
                if (replay.CommitmentId != commitmentId || replay.Amount != input.Amount)
                    throw new UserFriendlyException("commandId 已用于不同的预算操作请求。");
                await unitOfWork.CommitAsync();
                return;
            }
            await LockLineAsync(orgId, commitment.BudgetLineId);
            replay = await FindFlowAsync(orgId, commitment.BudgetLineId, input.CommandId, eventType);
            if (replay != null)
            {
                if (replay.CommitmentId != commitmentId || replay.Amount != input.Amount)
                    throw new UserFriendlyException("commandId 已用于不同的预算操作请求。");
                await unitOfWork.CommitAsync();
                return;
            }
            commitment = await db.Queryable<ErpBudgetCommitment>()
                .Where(x => x.Id == commitmentId && x.OrgId == orgId)
                .FirstAsync() ?? throw new UserFriendlyException("预算占用不存在。");
            var remaining = commitment.Amount - commitment.ExecutedAmount - commitment.ReleasedAmount;
            if (commitment.Status != "HELD" || input.Amount > remaining)
                throw new UserFriendlyException("本次金额超过预算占用剩余余额。");

            var now = DateTime.UtcNow;
            var executedAmount = commitment.ExecutedAmount + (execute ? input.Amount : 0);
            var releasedAmount = commitment.ReleasedAmount + (execute ? 0 : input.Amount);
            var status = executedAmount + releasedAmount == commitment.Amount ? "CLOSED" : "HELD";
            var commitmentChanged = await db.Updateable<ErpBudgetCommitment>()
                .SetColumns(x => new ErpBudgetCommitment
                {
                    ExecutedAmount = executedAmount,
                    ReleasedAmount = releasedAmount,
                    Status = status,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == commitmentId && x.OrgId == orgId && x.Revision == commitment.Revision)
                .ExecuteCommandAsync();
            if (commitmentChanged != 1) throw new UserFriendlyException("预算占用已被其他操作更新，请重试。");

            int lineChanged;
            if (execute)
            {
                lineChanged = await db.Updateable<ErpBudgetLine>()
                    .SetColumns(x => new ErpBudgetLine
                    {
                        ReservedAmount = x.ReservedAmount - input.Amount,
                        ExecutedAmount = x.ExecutedAmount + input.Amount,
                        Revision = x.Revision + 1
                    })
                    .Where(x => x.Id == commitment.BudgetLineId && x.ReservedAmount >= input.Amount)
                    .ExecuteCommandAsync();
            }
            else
            {
                lineChanged = await db.Updateable<ErpBudgetLine>()
                    .SetColumns(x => new ErpBudgetLine { ReservedAmount = x.ReservedAmount - input.Amount, Revision = x.Revision + 1 })
                    .Where(x => x.Id == commitment.BudgetLineId && x.ReservedAmount >= input.Amount)
                    .ExecuteCommandAsync();
            }
            if (lineChanged != 1) throw new UserFriendlyException("预算占用余额不足或已变化，请刷新后重试。");
            await InsertFlowAsync(orgId, commitment.BudgetLineId, commitmentId, input.CommandId, eventType, input.Amount, userId, now);
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task FillBudgetSummaryAsync(List<ErpBudgetDto> dtos, List<ErpBudget> budgets)
    {
        if (budgets.Count == 0) return;
        var budgetIds = budgets.Select(x => x.Id).ToList();
        var lines = await db.Queryable<ErpBudgetLine>().Where(x => budgetIds.Contains(x.BudgetId)).ToListAsync();
        foreach (var dto in dtos)
        {
            var own = lines.Where(x => x.BudgetId == dto.Id).ToList();
            dto.ApprovedAmount = own.Sum(x => x.ApprovedAmount);
            dto.ReservedAmount = own.Sum(x => x.ReservedAmount);
            dto.ExecutedAmount = own.Sum(x => x.ExecutedAmount);
        }
        var projectIds = budgets.Where(x => x.ProjectId.HasValue).Select(x => x.ProjectId!.Value).Distinct().ToList();
        if (projectIds.Count == 0) return;
        var projects = await db.Queryable<ErpProject>().Where(x => projectIds.Contains(x.Id))
            .Select(x => new { x.Id, x.ProjectNo, x.Name }).ToListAsync();
        var projectMap = projects.ToDictionary(x => x.Id);
        foreach (var dto in dtos.Where(x => x.ProjectId.HasValue))
            if (projectMap.TryGetValue(dto.ProjectId!.Value, out var project))
            {
                dto.ProjectNo = project.ProjectNo;
                dto.ProjectName = project.Name;
            }
    }

    private async Task<ErpBudget> LockBudgetAsync(Guid orgId, Guid id)
    {
        var ids = await db.Ado.SqlQueryAsync<Guid>("select id from erp_budget where id=@id and org_id=@orgId for update",
            new SugarParameter("@id", id), new SugarParameter("@orgId", orgId));
        if (ids.Count == 0) throw new UserFriendlyException("预算不存在。");
        return await db.Queryable<ErpBudget>().Where(x => x.Id == id && x.OrgId == orgId).FirstAsync();
    }

    private async Task LockBudgetScopeAsync(Guid orgId, Guid? projectId, int year)
    {
        var key = $"erp-budget:{orgId:N}:{projectId?.ToString("N") ?? "org"}:{year}";
        await db.Ado.ExecuteCommandAsync("select pg_advisory_xact_lock(hashtext(@key))", new SugarParameter("@key", key));
    }

    private async Task<(ErpBudgetLine Line, ErpBudget Budget)> LockLineAsync(Guid orgId, Guid lineId)
    {
        var ids = await db.Ado.SqlQueryAsync<Guid>(
            "select line.id from erp_budget_line line join erp_budget budget on budget.id=line.budget_id where line.id=@lineId and budget.org_id=@orgId for update of line",
            new SugarParameter("@lineId", lineId), new SugarParameter("@orgId", orgId));
        if (ids.Count == 0) throw new UserFriendlyException("预算额度行不存在。");
        var line = await db.Queryable<ErpBudgetLine>().Where(x => x.Id == lineId).FirstAsync();
        var budget = await db.Queryable<ErpBudget>().Where(x => x.Id == line.BudgetId && x.OrgId == orgId).FirstAsync();
        return (line, budget);
    }

    private async Task EnsureLineOrgAsync(Guid orgId, Guid lineId)
    {
        if (!await db.Queryable<ErpBudgetLine, ErpBudget>((line, budget) => new object[] { JoinType.Inner, line.BudgetId == budget.Id })
                .Where((line, budget) => line.Id == lineId && budget.OrgId == orgId)
                .AnyAsync())
            throw new UserFriendlyException("预算额度行不存在。");
    }

    private Task<ErpBudgetFlow?> FindFlowAsync(Guid orgId, Guid lineId, Guid commandId, string eventType) =>
        db.Queryable<ErpBudgetFlow>()
            .Where(x => x.OrgId == orgId && x.BudgetLineId == lineId && x.CommandId == commandId && x.EventType == eventType)
            .FirstAsync();

    private Task<int> InsertFlowAsync(Guid orgId, Guid lineId, Guid commitmentId, Guid commandId, string eventType, decimal amount, Guid userId, DateTime now) =>
        db.Insertable(new ErpBudgetFlow
        {
            Id = IdGenerator.New(), OrgId = orgId, BudgetLineId = lineId, CommitmentId = commitmentId,
            CommandId = commandId, EventType = eventType, Amount = amount, OperatorUserId = userId, OccurredAt = now
        }).ExecuteCommandAsync();

    private static ErpBudgetDto MapBudget(ErpBudget x) => new()
    {
        Id = x.Id, DocumentNo = x.DocumentNo, DocumentDate = x.DocumentDate, ProjectId = x.ProjectId,
        Year = x.Year, VersionNo = x.VersionNo, CurrencyCode = x.CurrencyCode, Status = x.Status,
        Revision = x.Revision, CreatedAt = x.CreatedAt, PublishedAt = x.PublishedAt, ClosedAt = x.ClosedAt
    };

    private static List<(string SubjectCode, string Period, decimal ApprovedAmount)> NormalizeLines(List<SaveErpBudgetLineInput> input)
    {
        if (input.Count is 0 or > 500) throw new UserFriendlyException("预算额度行不能为空且最多 500 行。");
        var result = input.Select(x => (
            SubjectCode: RequireCode(x.SubjectCode, 50, "预算科目不能为空。"),
            Period: RequireCode(x.Period, 16, "预算期间不能为空。"),
            x.ApprovedAmount)).ToList();
        if (result.Any(x => x.ApprovedAmount < 0)) throw new UserFriendlyException("预算金额不能小于零。");
        if (result.GroupBy(x => new { x.SubjectCode, x.Period }).Any(x => x.Count() > 1))
            throw new UserFriendlyException("同一预算科目和期间只能出现一次。");
        return result;
    }

    private static string RequireCode(string value, int maxLength, string message)
    {
        var text = value?.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(text) || text.Length > maxLength) throw new UserFriendlyException(message);
        return text;
    }

    private static string? NormalizeOptional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim().ToUpperInvariant();
}
