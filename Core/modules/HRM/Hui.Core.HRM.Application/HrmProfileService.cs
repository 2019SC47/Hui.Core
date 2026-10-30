using Hui.Core.HRM.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.HRM;

public sealed class HrmProfileService(ISqlSugarClient db) : IHrmProfileService, ITransientDependency
{
    public async Task<HrmMyProfileDto?> GetMyProfileAsync(Guid orgId, Guid userId)
    {
        var employee = await LoadEmployeeAsync(orgId, userId);
        if (employee == null) return null;
        var deptName = await LoadDeptNameAsync(orgId, employee.DeptId);
        var current = await db.Queryable<HrmAssignment>()
            .Where(x => x.OrgId == orgId && x.EmployeeId == employee.Id && x.Status == HrmAssignmentStatuses.Active)
            .OrderByDescending(x => x.EffectiveFrom)
            .FirstAsync();
        return new HrmMyProfileDto
        {
            Id = employee.Id, EmployeeNo = employee.EmployeeNo, Name = employee.Name, DeptName = deptName,
            JobTitle = employee.JobTitle, State = employee.State, JoinedAt = employee.JoinedAt, LeftAt = employee.LeftAt,
            Mobile = employee.Mobile, Email = employee.Email, CurrentAssignment = ToAssignmentDto(current),
            AssignmentCount = await db.Queryable<HrmAssignment>().CountAsync(x => x.OrgId == orgId && x.EmployeeId == employee.Id),
            ContractCount = await db.Queryable<HrmContract>().CountAsync(x => x.OrgId == orgId && x.EmployeeId == employee.Id)
        };
    }

    public async Task<PageResult<HrmMyAssignmentDto>> GetMyAssignmentsAsync(Guid orgId, Guid userId, PageRequest input)
    {
        var employee = await LoadEmployeeAsync(orgId, userId);
        if (employee == null) return new PageResult<HrmMyAssignmentDto>([], 0, 1, input.PageSize);
        var (pageIndex, pageSize) = Normalize(input);
        RefAsync<int> total = 0;
        var rows = await db.Queryable<HrmAssignment>()
            .Where(x => x.OrgId == orgId && x.EmployeeId == employee.Id)
            .OrderByDescending(x => x.EffectiveFrom)
            .OrderBy(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        var items = rows.Select(x => new HrmMyAssignmentDto
        {
            Id = x.Id, DeptName = x.DeptName, JobTitle = x.JobTitle, EffectiveFrom = x.EffectiveFrom,
            EffectiveTo = x.EffectiveTo, Status = x.Status
        }).ToList();
        return new(items, total.Value, pageIndex, pageSize);
    }

    public async Task<PageResult<HrmMyContractDto>> GetMyContractsAsync(Guid orgId, Guid userId, PageRequest input)
    {
        var employee = await LoadEmployeeAsync(orgId, userId);
        if (employee == null) return new PageResult<HrmMyContractDto>([], 0, 1, input.PageSize);
        var (pageIndex, pageSize) = Normalize(input);
        RefAsync<int> total = 0;
        var rows = await db.Queryable<HrmContract>()
            .Where(x => x.OrgId == orgId && x.EmployeeId == employee.Id)
            .OrderByDescending(x => x.StartDate)
            .OrderBy(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        var items = await MapContractsAsync(orgId, rows);
        return new(items, total.Value, pageIndex, pageSize);
    }

    public async Task<HrmMyContractDto?> GetMyContractAsync(Guid orgId, Guid userId, Guid id)
    {
        var employee = await LoadEmployeeAsync(orgId, userId);
        if (employee == null) return null;
        var contract = await db.Queryable<HrmContract>()
            .Where(x => x.OrgId == orgId && x.Id == id && x.EmployeeId == employee.Id).FirstAsync();
        if (contract == null) return null;
        return (await MapContractsAsync(orgId, [contract])).Single();
    }

    private async Task<SEmployee?> LoadEmployeeAsync(Guid orgId, Guid userId) =>
        await db.Queryable<SEmployee>().Where(x => x.OrgId == orgId && x.UserId == userId).FirstAsync();

    private async Task<string?> LoadDeptNameAsync(Guid orgId, Guid deptId) =>
        await db.Queryable<SDepartment>().Where(x => x.OrgId == orgId && x.Id == deptId)
            .Select(x => x.Name).FirstAsync();

    private async Task<List<HrmMyContractDto>> MapContractsAsync(Guid orgId, List<HrmContract> contracts)
    {
        if (contracts.Count == 0) return [];
        var contractIds = contracts.Select(x => x.Id).ToList();
        var attachments = await db.Queryable<HrmContractAttachment>()
            .Where(x => contractIds.Contains(x.ContractId)).OrderBy(x => x.SortOrder).ToListAsync();
        var byContract = attachments.GroupBy(x => x.ContractId).ToDictionary(x => x.Key, x => x.ToList());
        return contracts.Select(contract => new HrmMyContractDto
        {
            Id = contract.Id, ContractNo = contract.ContractNo, ContractType = contract.ContractType,
            StartDate = contract.StartDate, EndDate = contract.EndDate, SignedDate = contract.SignedDate,
            Status = contract.Status,
            Attachments = (byContract.GetValueOrDefault(contract.Id) ?? []).Select(x => new HrmMyContractAttachmentDto
            {
                FileId = x.FileId, FileName = x.FileName, FileSize = x.FileSize
            }).ToList()
        }).ToList();
    }

    private static HrmMyAssignmentDto? ToAssignmentDto(HrmAssignment? assignment) => assignment == null ? null : new HrmMyAssignmentDto
    {
        Id = assignment.Id, DeptName = assignment.DeptName, JobTitle = assignment.JobTitle,
        EffectiveFrom = assignment.EffectiveFrom, EffectiveTo = assignment.EffectiveTo, Status = assignment.Status
    };

    private static (int PageIndex, int PageSize) Normalize(PageRequest input) =>
        (input.PageIndex < 1 ? 1 : input.PageIndex, input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000));
}
