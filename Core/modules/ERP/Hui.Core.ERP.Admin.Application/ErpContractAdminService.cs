using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.DataExport;
using Hui.Core.System.Dashboard;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpContractAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IDashboardChangeNotifier dashboardNotifier) : ITransientDependency
{
    private static readonly IReadOnlyList<ExportColumnDefinition<ErpContractDto>> ExportColumns = ExportSchema.Create<ErpContractDto>(
        new() { Id = "status", Kind = ExportCellKind.Text, Value = row => row.Status switch
            { "DRAFT" => "草稿", "SIGNED" => "已签署", _ => throw new UserFriendlyException("合同状态无法识别，请先核对数据。") } },
        new() { Id = "contractType", Kind = ExportCellKind.Text, Value = row => row.ContractType switch
            { "PURCHASE" => "采购合同", "SALES" => "销售合同", "PROJECT" => "项目合同", _ => throw new UserFriendlyException("合同类型无法识别，请先核对数据。") } },
        new() { Id = "counterpartyType", Kind = ExportCellKind.Text, Value = row => row.CounterpartyType switch
            { "SUPPLIER" => "供应商", "CUSTOMER" => "客户", _ => throw new UserFriendlyException("合同对方类型无法识别，请先核对数据。") } });

    public IReadOnlyList<ExportColumnInfoDto> GetExportSchema() => ExportSchema.Describe(ExportColumns);

    public Task<MemoryStream> ExportAsync(Guid orgId, ExportRequest<ErpContractQuery> input,
        CancellationToken cancellationToken = default)
    {
        if (input.Filters == null || input.Layout == null) throw new UserFriendlyException("导出条件和表格布局不能为空。");
        var query = BuildListQuery(orgId, input.Filters);
        return ExcelExportService.ExportAsync(input.Layout, ExportColumns,
            async (limit, token) => await query.Take(limit).ToListAsync(token), "合同",
            (rows, selected, token) => selected.Any(column => column is "counterpartyCode" or "counterpartyName" or "projectNo" or "projectName")
                ? FillLabelsAsync(orgId, rows.ToList(), token) : Task.CompletedTask, cancellationToken);
    }

    public async Task<PageResult<ErpContractDto>> GetListAsync(Guid orgId, ErpContractQuery input)
    {
        RefAsync<int> total = 0;
        var items = await BuildListQuery(orgId, input).ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillLabelsAsync(orgId, items);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    private ISugarQueryable<ErpContractDto> BuildListQuery(Guid orgId, ErpContractQuery input)
    {
        if (orgId == Guid.Empty) throw new UserFriendlyException("无法识别当前组织，请重新登录。");
        var keyword = input.Keyword?.Trim();
        if (keyword?.Length > 200) throw new UserFriendlyException("查询关键词不能超过200个字符。");
        var contractType = input.ContractType?.Trim().ToUpperInvariant();
        var counterpartyType = input.CounterpartyType?.Trim().ToUpperInvariant();
        var status = input.Status?.Trim().ToUpperInvariant();
        return db.Queryable<ErpContract>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.DocumentNo.Contains(keyword!) || x.Title.Contains(keyword!))
            .WhereIF(!string.IsNullOrWhiteSpace(contractType), x => x.ContractType == contractType)
            .WhereIF(!string.IsNullOrWhiteSpace(counterpartyType), x => x.CounterpartyType == counterpartyType)
            .WhereIF(input.CounterpartyId.HasValue, x => x.CounterpartyId == input.CounterpartyId)
            .WhereIF(!string.IsNullOrWhiteSpace(status), x => x.Status == status)
            .OrderBy(x => x.UpdatedAt ?? x.CreatedAt, OrderByType.Desc)
            .OrderBy(x => x.Id, OrderByType.Desc)
            .Select(x => new ErpContractDto
            {
                Id = x.Id, DocumentNo = x.DocumentNo, ContractType = x.ContractType,
                CounterpartyType = x.CounterpartyType, CounterpartyId = x.CounterpartyId,
                ProjectId = x.ProjectId, Title = x.Title, CurrentVersionId = x.CurrentVersionId,
                SignedVersionId = x.SignedVersionId, StartDate = x.StartDate, EndDate = x.EndDate,
                TotalAmount = x.TotalAmount, CurrencyCode = x.CurrencyCode, Status = x.Status,
                Revision = x.Revision, SignedAt = x.SignedAt, CreatedAt = x.CreatedAt
            });
    }

    public async Task<ErpContractDto?> GetAsync(Guid orgId, Guid id)
    {
        var contract = await db.Queryable<ErpContract>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (contract == null) return null;
        ErpContractVersionDto? current = null;
        if (contract.CurrentVersionId.HasValue)
        {
            current = await db.Queryable<ErpContractVersion>()
                .Where(x => x.Id == contract.CurrentVersionId.Value && x.ContractId == id)
                .Select(x => new ErpContractVersionDto
                {
                    Id = x.Id, ContractId = x.ContractId, VersionNo = x.VersionNo, Terms = x.Terms,
                    Amount = x.Amount, Checksum = x.Checksum, CreatedBy = x.CreatedBy, CreatedAt = x.CreatedAt
                }).FirstAsync();
        }
        var result = MapContract(contract, current);
        await FillLabelsAsync(orgId, [result]);
        return result;
    }

    private async Task FillLabelsAsync(Guid orgId, List<ErpContractDto> items, CancellationToken cancellationToken = default)
    {
        if (items.Count == 0) return;

        var supplierIds = items.Where(x => x.CounterpartyType == "SUPPLIER").Select(x => x.CounterpartyId).Distinct().ToList();
        var customerIds = items.Where(x => x.CounterpartyType == "CUSTOMER").Select(x => x.CounterpartyId).Distinct().ToList();
        var projectIds = items.Where(x => x.ProjectId.HasValue).Select(x => x.ProjectId!.Value).Distinct().ToList();

        var suppliers = await db.Queryable<ErpSupplier>()
            .Where(x => x.OrgId == orgId && supplierIds.Contains(x.Id))
            .Select(x => new { x.Id, x.Code, x.Name }).ToListAsync(cancellationToken);
        var customers = await db.Queryable<ErpCustomer>()
            .Where(x => x.OrgId == orgId && customerIds.Contains(x.Id))
            .Select(x => new { x.Id, x.Code, x.Name }).ToListAsync(cancellationToken);
        var projects = await db.Queryable<ErpProject>()
            .Where(x => x.OrgId == orgId && projectIds.Contains(x.Id))
            .Select(x => new { x.Id, x.ProjectNo, x.Name }).ToListAsync(cancellationToken);

        var supplierMap = suppliers.ToDictionary(x => x.Id);
        var customerMap = customers.ToDictionary(x => x.Id);
        var projectMap = projects.ToDictionary(x => x.Id);
        foreach (var item in items)
        {
            if (item.CounterpartyType == "SUPPLIER" && supplierMap.TryGetValue(item.CounterpartyId, out var supplier))
            {
                item.CounterpartyCode = supplier.Code;
                item.CounterpartyName = supplier.Name;
            }
            else if (item.CounterpartyType == "CUSTOMER" && customerMap.TryGetValue(item.CounterpartyId, out var customer))
            {
                item.CounterpartyCode = customer.Code;
                item.CounterpartyName = customer.Name;
            }

            if (item.ProjectId.HasValue && projectMap.TryGetValue(item.ProjectId.Value, out var project))
            {
                item.ProjectNo = project.ProjectNo;
                item.ProjectName = project.Name;
            }
        }
    }

    public Task<List<ErpContractVersionDto>> GetVersionsAsync(Guid orgId, Guid id) =>
        db.Queryable<ErpContractVersion, ErpContract>((version, contract) =>
                new object[] { JoinType.Inner, version.ContractId == contract.Id })
            .Where((version, contract) => contract.Id == id && contract.OrgId == orgId)
            .OrderBy((version, contract) => version.VersionNo, OrderByType.Desc)
            .Select((version, contract) => new ErpContractVersionDto
            {
                Id = version.Id, ContractId = version.ContractId, VersionNo = version.VersionNo,
                Terms = version.Terms, Amount = version.Amount, Checksum = version.Checksum,
                CreatedBy = version.CreatedBy, CreatedAt = version.CreatedAt
            }).ToListAsync();

    public async Task<Guid> CreateAsync(Guid orgId, Guid userId, CreateErpContractInput input)
    {
        var contractType = input.ContractType.Trim().ToUpperInvariant();
        var counterpartyType = input.CounterpartyType.Trim().ToUpperInvariant();
        if (contractType is not ("PURCHASE" or "SALES" or "PROJECT"))
            throw new UserFriendlyException("合同类型只支持 PURCHASE / SALES / PROJECT。");
        if (counterpartyType is not ("SUPPLIER" or "CUSTOMER"))
            throw new UserFriendlyException("合同相对方类型只支持 SUPPLIER / CUSTOMER。");
        if (contractType == "PURCHASE" && counterpartyType != "SUPPLIER")
            throw new UserFriendlyException("采购合同的相对方必须是供应商。");
        if (contractType == "SALES" && counterpartyType != "CUSTOMER")
            throw new UserFriendlyException("销售合同的相对方必须是客户。");
        if (input.TotalAmount < 0) throw new UserFriendlyException("合同金额不能小于零。");
        if (input.StartDate.HasValue && input.EndDate.HasValue && input.EndDate.Value.Date < input.StartDate.Value.Date)
            throw new UserFriendlyException("合同结束日期不能早于开始日期。");
        var title = input.Title.Trim();
        if (string.IsNullOrWhiteSpace(title)) throw new UserFriendlyException("合同标题不能为空。");

        await ValidateReferencesAsync(orgId, counterpartyType, input.CounterpartyId, input.ProjectId, input.CurrencyCode);
        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        await db.Insertable(new ErpContract
        {
            Id = id,
            OrgId = orgId,
            DocumentNo = $"CT{now:yyyyMMdd}{id.ToString("N")[16..]}",
            ContractType = contractType,
            CounterpartyType = counterpartyType,
            CounterpartyId = input.CounterpartyId,
            ProjectId = input.ProjectId,
            Title = title,
            StartDate = input.StartDate?.Date,
            EndDate = input.EndDate?.Date,
            TotalAmount = input.TotalAmount,
            CurrencyCode = input.CurrencyCode.Trim().ToUpperInvariant(),
            CreatedBy = userId,
            CreatedAt = now
        }).ExecuteCommandAsync();
        await dashboardNotifier.NotifyAsync(orgId, DashboardScreenCodes.Executive, "erp.contract.created");
        return id;
    }

    public async Task<ErpContractVersionDto> CreateVersionAsync(Guid orgId, Guid userId, Guid id, CreateErpContractVersionInput input)
    {
        if (string.IsNullOrWhiteSpace(input.Terms)) throw new UserFriendlyException("合同条款不能为空。");
        if (input.Amount < 0) throw new UserFriendlyException("合同版本金额不能小于零。");
        var contract = await GetContractOrThrowAsync(orgId, id);
        if (contract.Status != "DRAFT") throw new UserFriendlyException("已签署合同不能新增版本。");
        var versionId = IdGenerator.New();
        var now = DateTime.UtcNow;
        var checksumSource = input.Terms + "\n" + input.Amount.ToString("0.00", CultureInfo.InvariantCulture);
        var checksum = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(checksumSource))).ToLowerInvariant();

        await unitOfWork.BeginAsync();
        try
        {
            var latest = await db.Queryable<ErpContractVersion>()
                .Where(x => x.ContractId == id)
                .OrderBy(x => x.VersionNo, OrderByType.Desc)
                .FirstAsync();
            var versionNo = (latest?.VersionNo ?? 0) + 1;
            var changed = await db.Updateable<ErpContract>()
                .SetColumns(x => new ErpContract
                {
                    CurrentVersionId = versionId,
                    TotalAmount = input.Amount,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.OrgId == orgId && x.Status == "DRAFT" && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("合同已被其他人修改，请刷新后重试。");
            var version = new ErpContractVersion
            {
                Id = versionId, ContractId = id, VersionNo = versionNo, Terms = input.Terms,
                Amount = input.Amount, Checksum = checksum, CreatedBy = userId, CreatedAt = now
            };
            await db.Insertable(version).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return MapVersion(version);
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task SignAsync(Guid orgId, Guid userId, Guid id, SignErpContractInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("签署命令ID不能为空。");
        var version = await db.Queryable<ErpContractVersion>()
            .Where(x => x.Id == input.VersionId && x.ContractId == id)
            .FirstAsync();
        if (version == null) throw new UserFriendlyException("合同签署版本不存在。");
        var now = DateTime.UtcNow;
        var changed = await db.Updateable<ErpContract>()
            .SetColumns(x => new ErpContract
            {
                CurrentVersionId = input.VersionId,
                SignedVersionId = input.VersionId,
                TotalAmount = version.Amount,
                Status = "SIGNED",
                SignCommandId = input.CommandId,
                SignedBy = userId,
                SignedAt = now,
                Revision = x.Revision + 1,
                UpdatedAt = now
            })
            .Where(x => x.Id == id && x.OrgId == orgId && x.Status == "DRAFT" && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (changed > 0)
        {
            await dashboardNotifier.NotifyAsync(orgId, DashboardScreenCodes.Executive, "erp.contract.signed");
            return;
        }
        var current = await GetContractOrThrowAsync(orgId, id);
        if (current.Status == "SIGNED" && current.SignCommandId == input.CommandId) return;
        throw new UserFriendlyException("合同版本冲突或当前状态不能签署。");
    }

    private async Task ValidateReferencesAsync(Guid orgId, string counterpartyType, Guid counterpartyId, Guid? projectId, string currencyCode)
    {
        if (counterpartyId == Guid.Empty) throw new UserFriendlyException("合同相对方不能为空。");
        var counterpartyExists = counterpartyType == "SUPPLIER"
            ? await db.Queryable<ErpSupplier>().AnyAsync(x => x.OrgId == orgId && x.Id == counterpartyId && x.Enabled)
            : await db.Queryable<ErpCustomer>().AnyAsync(x => x.OrgId == orgId && x.Id == counterpartyId && x.Enabled);
        if (!counterpartyExists) throw new UserFriendlyException("合同相对方不存在、不属于当前组织或已停用。");
        if (projectId.HasValue && !await db.Queryable<ErpProject>().AnyAsync(x => x.OrgId == orgId && x.Id == projectId.Value && x.Enabled))
            throw new UserFriendlyException("项目不存在、不属于当前组织或已停用。");
        var code = currencyCode.Trim().ToUpperInvariant();
        if (code.Length != 3 || !await db.Queryable<ErpCurrency>().AnyAsync(x => x.Code == code && x.Enabled))
            throw new UserFriendlyException("币种不存在或已停用。");
    }

    private async Task<ErpContract> GetContractOrThrowAsync(Guid orgId, Guid id) =>
        await db.Queryable<ErpContract>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync()
        ?? throw new UserFriendlyException("合同不存在。");

    private static ErpContractDto MapContract(ErpContract x, ErpContractVersionDto? current) => new()
    {
        Id = x.Id, DocumentNo = x.DocumentNo, ContractType = x.ContractType, CounterpartyType = x.CounterpartyType,
        CounterpartyId = x.CounterpartyId, ProjectId = x.ProjectId, Title = x.Title,
        CurrentVersionId = x.CurrentVersionId, SignedVersionId = x.SignedVersionId,
        StartDate = x.StartDate, EndDate = x.EndDate, TotalAmount = x.TotalAmount, CurrencyCode = x.CurrencyCode,
        Status = x.Status, Revision = x.Revision, SignedAt = x.SignedAt, CreatedAt = x.CreatedAt, CurrentVersion = current
    };

    private static ErpContractVersionDto MapVersion(ErpContractVersion x) => new()
    {
        Id = x.Id, ContractId = x.ContractId, VersionNo = x.VersionNo, Terms = x.Terms,
        Amount = x.Amount, Checksum = x.Checksum, CreatedBy = x.CreatedBy, CreatedAt = x.CreatedAt
    };
}
