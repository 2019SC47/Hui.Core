using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpPurchaseRequestAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IWorkflowRuntime workflowRuntime) : ITransientDependency
{
    public async Task<PageResult<ErpDocumentListDto>> GetListAsync(Guid orgId, ErpDocumentQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var status = input.Status?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpPurchaseRequest>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(!string.IsNullOrEmpty(keyword), x => x.RequestNo.Contains(keyword!))
            .WhereIF(!string.IsNullOrEmpty(status), x => x.Status == status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ErpDocumentListDto { Id = x.Id, DocumentNo = x.RequestNo,
                Status = x.Status, ProjectId = x.ProjectId, CreatedAt = x.CreatedAt, Revision = x.Revision })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillProjectLabelsAsync(orgId, rows);
        return new PageResult<ErpDocumentListDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ErpPurchaseRequestDetailDto?> GetAsync(Guid orgId, Guid id)
    {
        var header = await db.Queryable<ErpPurchaseRequest>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (header == null) return null;
        var items = await db.Queryable<ErpPurchaseRequestItem>().Where(x => x.RequestId == id)
            .OrderBy(x => x.LineNo)
            .Select(x => new ErpPurchaseRequestItemDto { Id = x.Id, LineNo = x.LineNo,
                MaterialId = x.MaterialId, MaterialName = x.MaterialName, Specification = x.Specification,
                UomId = x.UomId, Quantity = x.Quantity, RequiredDate = x.RequiredDate, Remark = x.Remark })
            .ToListAsync();
        var project = header.ProjectId.HasValue
            ? await db.Queryable<ErpProject>().Where(x => x.OrgId == orgId && x.Id == header.ProjectId.Value).FirstAsync()
            : null;
        var department = header.DepartmentId.HasValue
            ? await db.Queryable<SDepartment>().Where(x => x.OrgId == orgId && x.Id == header.DepartmentId.Value).FirstAsync()
            : null;
        return new ErpPurchaseRequestDetailDto { Id = id, RequestNo = header.RequestNo,
            ProjectId = header.ProjectId, ApplicantUserId = header.ApplicantUserId,
            ProjectNo = project?.ProjectNo, ProjectName = project?.Name,
            DepartmentId = header.DepartmentId, DepartmentName = department?.Name, RequestDate = header.RequestDate,
            Reason = header.Reason, Status = header.Status, Revision = header.Revision, Items = items };
    }

    private async Task FillProjectLabelsAsync(Guid orgId, List<ErpDocumentListDto> rows)
    {
        var ids = rows.Where(x => x.ProjectId.HasValue).Select(x => x.ProjectId!.Value).Distinct().ToList();
        if (ids.Count == 0) return;
        var projects = await db.Queryable<ErpProject>().Where(x => x.OrgId == orgId && ids.Contains(x.Id)).ToListAsync();
        var map = projects.ToDictionary(x => x.Id);
        foreach (var row in rows)
        {
            if (!row.ProjectId.HasValue || !map.TryGetValue(row.ProjectId.Value, out var project)) continue;
            row.ProjectNo = project.ProjectNo;
            row.ProjectName = project.Name;
        }
    }

    public async Task<Guid> SaveAsync(Guid orgId, Guid userId, SaveErpPurchaseRequestInput input)
    {
        if (input.Items.Count == 0 || input.Items.Any(x => x.Quantity <= 0 || x.RequiredDate == default))
            throw new UserFriendlyException("请购明细必须填写物料、正数数量和需求日期。");
        if (string.IsNullOrWhiteSpace(input.Reason)) throw new UserFriendlyException("请购原因不能为空。");
        if (input.ProjectId.HasValue && !await db.Queryable<ErpProject>()
                .AnyAsync(x => x.OrgId == orgId && x.Id == input.ProjectId.Value && x.Enabled))
            throw new UserFriendlyException("项目不在当前组织或已停用。");
        if (input.DepartmentId.HasValue && !await db.Queryable<SDepartment>()
                .AnyAsync(x => x.OrgId == orgId && x.Id == input.DepartmentId.Value && x.Enabled))
            throw new UserFriendlyException("部门不在当前组织或已停用。");
        var materialIds = input.Items.Select(x => x.MaterialId).Distinct().ToList();
        var materials = await db.Queryable<ErpMaterial>()
            .Where(x => x.OrgId == orgId && x.Enabled && materialIds.Contains(x.Id)).ToListAsync();
        if (materials.Count != materialIds.Count) throw new UserFriendlyException("请购物料不在当前组织或已停用。");
        var materialMap = materials.ToDictionary(x => x.Id);
        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        var items = input.Items.Select((item, index) =>
        {
            var material = materialMap[item.MaterialId];
            return new ErpPurchaseRequestItem { Id = IdGenerator.New(), RequestId = id,
                LineNo = index + 1, MaterialId = material.Id, MaterialName = material.Name,
                Specification = material.Specification, UomId = material.BaseUomId,
                Quantity = item.Quantity, RequiredDate = item.RequiredDate.Date,
                Remark = string.IsNullOrWhiteSpace(item.Remark) ? null : item.Remark.Trim() };
        }).ToList();

        await unitOfWork.BeginAsync();
        try
        {
            if (input.Id.HasValue)
            {
                if (!input.Revision.HasValue) throw new UserFriendlyException("修改请购单需要 revision。");
                var changed = await db.Updateable<ErpPurchaseRequest>()
                    .SetColumns(x => new ErpPurchaseRequest { ProjectId = input.ProjectId,
                        DepartmentId = input.DepartmentId, Reason = input.Reason.Trim(),
                        Revision = x.Revision + 1, UpdatedAt = now })
                    .Where(x => x.Id == id && x.OrgId == orgId && x.Status == "DRAFT" && x.Revision == input.Revision.Value)
                    .ExecuteCommandAsync();
                if (changed == 0) throw new UserFriendlyException("请购单不存在、已提交或已被其他人修改。");
                var oldItemIds = await db.Queryable<ErpPurchaseRequestItem>()
                    .Where(x => x.RequestId == id).Select(x => x.Id).ToListAsync();
                if (oldItemIds.Count > 0 &&
                    (await db.Queryable<ErpInquiryItem>()
                         .AnyAsync(x => x.SourceRequestItemId != null && oldItemIds.Contains(x.SourceRequestItemId.Value)) ||
                     await db.Queryable<ErpInquiryItemLink>()
                         .AnyAsync(x => oldItemIds.Contains(x.SourceRequestItemId)) ||
                     await db.Queryable<ErpPurchaseOrderItem>()
                         .AnyAsync(x => x.SourceRequestItemId != null && oldItemIds.Contains(x.SourceRequestItemId.Value)) ||
                     await db.Queryable<ErpPurchaseOrderItemLink>()
                         .AnyAsync(x => oldItemIds.Contains(x.SourceRequestItemId))))
                    throw new UserFriendlyException("请购单已有下游来源分配，不能改写明细。");
                await db.Deleteable<ErpPurchaseRequestItem>().Where(x => x.RequestId == id).ExecuteCommandAsync();
            }
            else
            {
                var header = new ErpPurchaseRequest { Id = id, OrgId = orgId,
                    RequestNo = $"PR{now:yyyyMMdd}{id.ToString("N")[16..]}", ProjectId = input.ProjectId,
                    ApplicantUserId = userId, DepartmentId = input.DepartmentId,
                    RequestDate = now.Date, Reason = input.Reason.Trim(), Status = "DRAFT",
                    CreatedBy = userId, CreatedAt = now };
                await db.Insertable(header).ExecuteCommandAsync();
            }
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

    public async Task<WorkflowStartResult> SubmitAsync(Guid orgId, Guid userId, Guid id, SubmitErpPurchaseRequestInput? input)
    {
        var request = await db.Queryable<ErpPurchaseRequest>()
            .Where(x => x.OrgId == orgId && x.Id == id)
            .FirstAsync() ?? throw new UserFriendlyException("请购单不存在。");
        if (request.Status != "DRAFT" && request.Status != "RETURNED")
            throw new UserFriendlyException($"当前状态（{request.Status}）不允许提交审批。");
        if (input?.Revision.HasValue == true && request.Revision != input.Revision.Value)
            throw new UserFriendlyException("请购单已被其他人修改，请刷新后重试。");
        var itemCount = await db.Queryable<ErpPurchaseRequestItem>()
            .Where(x => x.RequestId == id)
            .CountAsync();
        if (itemCount == 0)
            throw new UserFriendlyException("请购单明细为空，不能提交审批。");

        var commandId = input?.CommandId ?? IdGenerator.New();
        return await workflowRuntime.StartBusinessAsync(new StartWorkflowBusinessInput
        {
            BizType = "erp.purchase.request",
            BizId = id.ToString(),
            StarterId = userId,
            OrganizationId = orgId,
            CommandId = commandId
        });
    }
}

