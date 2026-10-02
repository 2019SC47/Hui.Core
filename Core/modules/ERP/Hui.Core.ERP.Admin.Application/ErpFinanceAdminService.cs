using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.UnitOfWork;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpFinanceAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IWorkflowRuntime workflowRuntime,
    IWorkflowService workflowService) : ITransientDependency
{
    public async Task<PageResult<ErpPayableDto>> GetPayablesAsync(Guid orgId, ErpPayableQuery input)
    {
        var status = input.Status?.Trim().ToUpperInvariant();
        var supplierId = input.SupplierId.GetValueOrDefault();
        var dueFrom = input.DueFrom?.Date;
        var dueTo = input.DueTo?.Date;
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpPayable, ErpSupplier>((payable, supplier) =>
                new object[] { JoinType.Inner, payable.SupplierId == supplier.Id })
            .Where((payable, supplier) => payable.OrgId == orgId)
            .WhereIF(input.SupplierId.HasValue, (payable, supplier) => payable.SupplierId == supplierId)
            .WhereIF(!string.IsNullOrWhiteSpace(status), (payable, supplier) => payable.Status == status)
            .WhereIF(dueFrom.HasValue, (payable, supplier) => payable.DueDate >= dueFrom)
            .WhereIF(dueTo.HasValue, (payable, supplier) => payable.DueDate <= dueTo)
            .OrderBy((payable, supplier) => payable.DueDate, OrderByType.Asc)
            .OrderBy((payable, supplier) => payable.CreatedAt, OrderByType.Desc)
            .Select((payable, supplier) => new ErpPayableDto
            {
                Id = payable.Id,
                SupplierId = payable.SupplierId,
                SupplierName = supplier.Name,
                SourceType = payable.SourceType,
                SourceId = payable.SourceId,
                CurrencyCode = payable.CurrencyCode,
                OriginalAmount = payable.OriginalAmount,
                AdjustedAmount = payable.AdjustedAmount,
                PaidAmount = payable.PaidAmount,
                ReservedPaymentAmount = payable.ReservedPaymentAmount,
                OutstandingAmount = payable.OriginalAmount + payable.AdjustedAmount - payable.PaidAmount,
                AvailablePaymentAmount = payable.OriginalAmount + payable.AdjustedAmount - payable.PaidAmount - payable.ReservedPaymentAmount,
                DueDate = payable.DueDate,
                Status = payable.Status,
                Revision = payable.Revision,
                CreatedAt = payable.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<ErpPaymentRequestDto>> GetPaymentRequestsAsync(Guid orgId, ErpPaymentRequestQuery input)
    {
        var status = input.Status?.Trim().ToUpperInvariant();
        var executionStatus = input.ExecutionStatus?.Trim().ToUpperInvariant();
        var supplierId = input.SupplierId.GetValueOrDefault();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpPaymentRequest, ErpSupplier>((request, supplier) =>
                new object[] { JoinType.Inner, request.SupplierId == supplier.Id })
            .Where((request, supplier) => request.OrgId == orgId)
            .WhereIF(input.SupplierId.HasValue, (request, supplier) => request.SupplierId == supplierId)
            .WhereIF(!string.IsNullOrWhiteSpace(status), (request, supplier) => request.Status == status)
            .WhereIF(!string.IsNullOrWhiteSpace(executionStatus),
                (request, supplier) => request.ExecutionStatus == executionStatus)
            .OrderBy((request, supplier) => request.CreatedAt, OrderByType.Desc)
            .Select((request, supplier) => new ErpPaymentRequestDto
            {
                Id = request.Id,
                DocumentNo = request.DocumentNo,
                DocumentDate = request.DocumentDate,
                SupplierId = request.SupplierId,
                SupplierName = supplier.Name,
                CurrencyCode = request.CurrencyCode,
                TotalAmount = request.TotalAmount,
                Status = request.Status,
                ExecutionStatus = request.ExecutionStatus,
                WorkflowInstanceId = request.WorkflowInstanceId,
                SubmittedAt = request.SubmittedAt,
                ApprovedAt = request.ApprovedAt,
                Revision = request.Revision,
                CreatedAt = request.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ErpPaymentRequestDto?> GetPaymentRequestAsync(Guid orgId, Guid id)
    {
        var dto = await db.Queryable<ErpPaymentRequest, ErpSupplier>((request, supplier) =>
                new object[] { JoinType.Inner, request.SupplierId == supplier.Id })
            .Where((request, supplier) => request.Id == id && request.OrgId == orgId)
            .Select((request, supplier) => new ErpPaymentRequestDto
            {
                Id = request.Id,
                DocumentNo = request.DocumentNo,
                DocumentDate = request.DocumentDate,
                SupplierId = request.SupplierId,
                SupplierName = supplier.Name,
                CurrencyCode = request.CurrencyCode,
                TotalAmount = request.TotalAmount,
                Status = request.Status,
                ExecutionStatus = request.ExecutionStatus,
                WorkflowInstanceId = request.WorkflowInstanceId,
                SubmittedAt = request.SubmittedAt,
                ApprovedAt = request.ApprovedAt,
                Revision = request.Revision,
                CreatedAt = request.CreatedAt
            }).FirstAsync();
        if (dto == null) return null;
        dto.Items = await db.Queryable<ErpPaymentRequestItem, ErpPayable>((item, payable) =>
                new object[] { JoinType.Inner, item.PayableId == payable.Id })
            .Where((item, payable) => item.RequestId == id && payable.OrgId == orgId)
            .OrderBy((item, payable) => item.LineNo)
            .Select((item, payable) => new ErpPaymentRequestItemDto
            {
                Id = item.Id,
                LineNo = item.LineNo,
                PayableId = item.PayableId,
                SourceType = payable.SourceType,
                SourceId = payable.SourceId,
                Amount = item.Amount,
                DueDate = payable.DueDate
            }).ToListAsync();
        return dto;
    }

    public async Task<Guid> SavePaymentRequestAsync(Guid orgId, Guid userId, SaveErpPaymentRequestInput input)
    {
        if (input.Items.Count is 0 or > 500) throw new UserFriendlyException("付款申请明细不能为空且最多 500 行。");
        if (input.Items.Any(x => x.Amount <= 0)) throw new UserFriendlyException("付款申请金额必须大于零。");
        if (input.Items.Select(x => x.PayableId).Distinct().Count() != input.Items.Count)
            throw new UserFriendlyException("同一应付只能在付款申请中出现一次。");

        var currencyCode = input.CurrencyCode.Trim().ToUpperInvariant();
        if (!await db.Queryable<ErpSupplier>().AnyAsync(x => x.Id == input.SupplierId && x.OrgId == orgId && x.Enabled))
            throw new UserFriendlyException("供应商不存在、不属于当前组织或已停用。");
        if (currencyCode.Length != 3 || !await db.Queryable<ErpCurrency>().AnyAsync(x => x.Code == currencyCode && x.Enabled))
            throw new UserFriendlyException("币种不存在或已停用。");

        var payableIds = input.Items.Select(x => x.PayableId).ToList();
        var payables = await db.Queryable<ErpPayable>()
            .Where(x => x.OrgId == orgId && payableIds.Contains(x.Id))
            .ToListAsync();
        if (payables.Count != payableIds.Count) throw new UserFriendlyException("付款申请包含无效应付记录。");
        var amountMap = input.Items.ToDictionary(x => x.PayableId, x => x.Amount);
        foreach (var payable in payables)
        {
            if (payable.SupplierId != input.SupplierId || payable.CurrencyCode != currencyCode)
                throw new UserFriendlyException("付款申请只能包含同一供应商、同一币种的应付。");
            if (payable.Status != "OPEN") throw new UserFriendlyException("付款申请包含已关闭的应付。");
            var available = payable.OriginalAmount + payable.AdjustedAmount - payable.PaidAmount - payable.ReservedPaymentAmount;
            if (amountMap[payable.Id] > available)
                throw new UserFriendlyException("付款申请金额超过应付当前可申请余额。");
        }

        var totalAmount = input.Items.Sum(x => x.Amount);
        var now = DateTime.UtcNow;
        var id = input.Id ?? IdGenerator.New();
        await unitOfWork.BeginAsync();
        try
        {
            if (input.Id.HasValue)
            {
                var changed = await db.Updateable<ErpPaymentRequest>()
                    .SetColumns(x => new ErpPaymentRequest
                    {
                        DocumentDate = input.DocumentDate.Date,
                        SupplierId = input.SupplierId,
                        CurrencyCode = currencyCode,
                        TotalAmount = totalAmount,
                        Revision = x.Revision + 1,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id && x.OrgId == orgId &&
                                (x.Status == "DRAFT" || x.Status == "RETURNED" || x.Status == "REJECTED") &&
                                x.Revision == input.ExpectedRevision)
                    .ExecuteCommandAsync();
                if (changed == 0) throw new UserFriendlyException("付款申请不存在、状态不可编辑或版本已变化。");
                await db.Deleteable<ErpPaymentRequestItem>().Where(x => x.RequestId == id).ExecuteCommandAsync();
            }
            else
            {
                await db.Insertable(new ErpPaymentRequest
                {
                    Id = id,
                    OrgId = orgId,
                    DocumentNo = $"PAYREQ{now:yyyyMMdd}{id.ToString("N")[20..]}",
                    DocumentDate = input.DocumentDate.Date,
                    SupplierId = input.SupplierId,
                    CurrencyCode = currencyCode,
                    TotalAmount = totalAmount,
                    CreatedBy = userId,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }

            var items = input.Items.Select((item, index) => new ErpPaymentRequestItem
            {
                Id = IdGenerator.New(),
                RequestId = id,
                LineNo = index + 1,
                PayableId = item.PayableId,
                Amount = item.Amount
            }).ToList();
            await db.Insertable(items).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<WorkflowStartResult> SubmitPaymentRequestAsync(
        Guid orgId,
        Guid userId,
        Guid id,
        SubmitErpPaymentRequestInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("提交命令ID不能为空。");
        var request = await db.Queryable<ErpPaymentRequest>()
            .Where(x => x.Id == id && x.OrgId == orgId)
            .FirstAsync() ?? throw new UserFriendlyException("付款申请不存在。");
        if (request.Status is not ("DRAFT" or "RETURNED" or "REJECTED"))
            throw new UserFriendlyException($"当前状态（{request.Status}）不允许提交审批。");
        if (request.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("付款申请已被其他人修改，请刷新后重试。");
        if (!await db.Queryable<ErpPaymentRequestItem>().AnyAsync(x => x.RequestId == id))
            throw new UserFriendlyException("付款申请明细为空，不能提交审批。");

        return await workflowRuntime.StartBusinessAsync(new StartWorkflowBusinessInput
        {
            BizType = ErpPaymentRequestWorkflowBinding.BizType,
            BizId = id.ToString(),
            StarterId = userId,
            OrganizationId = orgId,
            CommandId = input.CommandId
        });
    }

    public async Task CancelPaymentRequestAsync(Guid orgId, Guid userId, Guid id, CancelErpPaymentRequestInput input)
    {
        var request = await db.Queryable<ErpPaymentRequest>()
            .Where(x => x.Id == id && x.OrgId == orgId)
            .FirstAsync() ?? throw new UserFriendlyException("付款申请不存在。");
        if (request.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("付款申请已被其他人修改，请刷新后重试。");

        if (request.Status == "PENDING_APPROVAL")
        {
            if (!request.WorkflowInstanceId.HasValue) throw new UserFriendlyException("付款申请审批实例不存在。");
            await workflowService.CancelAsync(request.WorkflowInstanceId.Value, userId, input.Comment?.Trim());
            return;
        }

        if (request.Status is not ("DRAFT" or "RETURNED" or "REJECTED"))
            throw new UserFriendlyException("当前付款申请状态不能取消。");

        var now = DateTime.UtcNow;
        var changed = await db.Updateable<ErpPaymentRequest>()
            .SetColumns(x => new ErpPaymentRequest
            {
                Status = "CANCELED",
                ClosedAt = now,
                Revision = x.Revision + 1,
                UpdatedAt = now
            })
            .Where(x => x.Id == id && x.OrgId == orgId && x.Revision == input.ExpectedRevision &&
                        (x.Status == "DRAFT" || x.Status == "RETURNED" || x.Status == "REJECTED"))
            .ExecuteCommandAsync();
        if (changed == 0) throw new UserFriendlyException("付款申请状态或版本已变化，请刷新后重试。");
    }
}
