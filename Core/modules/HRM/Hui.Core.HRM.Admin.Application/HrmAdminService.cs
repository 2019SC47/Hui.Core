using System.ComponentModel.DataAnnotations;
using System.Security.Cryptography;
using System.Text;
using Hui.Core.HRM.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Storage.Entities;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.HRM.Admin;

public sealed class HrmAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : IHrmAdminService, ITransientDependency
{
    private const int MaxAttachments = 20;

    public async Task<PageResult<HrmEmployeeDto>> GetEmployeesAsync(Guid orgId, HrmEmployeeQuery input)
    {
        Validate(input);
        var (pageIndex, pageSize) = Normalize(input);
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<SEmployee>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.DeptId.HasValue, x => x.DeptId == input.DeptId!.Value)
            .WhereIF(input.State.HasValue, x => x.State == input.State!.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x =>
                x.Name.Contains(keyword!) || x.EmployeeNo.Contains(keyword!) || (x.JobTitle != null && x.JobTitle.Contains(keyword!)))
            .OrderBy(x => x.EmployeeNo)
            .OrderBy(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        var items = await MapEmployeesAsync(orgId, rows);
        return new(items, total.Value, pageIndex, pageSize);
    }

    public async Task<HrmEmployeeDetailDto?> GetEmployeeAsync(Guid orgId, Guid id)
    {
        var employee = await db.Queryable<SEmployee>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (employee == null) return null;
        var mapped = (await MapEmployeesAsync(orgId, [employee])).Single();
        var current = await db.Queryable<HrmAssignment>()
            .Where(x => x.OrgId == orgId && x.EmployeeId == id && x.Status == HrmAssignmentStatuses.Active)
            .OrderByDescending(x => x.EffectiveFrom)
            .FirstAsync();
        var detail = new HrmEmployeeDetailDto
        {
            Id = mapped.Id,
            UserId = mapped.UserId,
            EmployeeNo = mapped.EmployeeNo,
            Name = mapped.Name,
            DeptId = mapped.DeptId,
            DeptName = mapped.DeptName,
            JobTitle = mapped.JobTitle,
            State = mapped.State,
            JoinedAt = mapped.JoinedAt,
            LeftAt = mapped.LeftAt,
            Mobile = employee.Mobile,
            Email = employee.Email,
            AssignmentCount = await db.Queryable<HrmAssignment>().CountAsync(x => x.OrgId == orgId && x.EmployeeId == id),
            ContractCount = await db.Queryable<HrmContract>().CountAsync(x => x.OrgId == orgId && x.EmployeeId == id)
        };
        if (current != null)
        {
            var names = await LoadNamesAsync(orgId, [current.CreatedBy]);
            detail.CurrentAssignment = ToAssignmentDto(current, names.GetValueOrDefault(current.CreatedBy));
        }
        return detail;
    }

    public async Task<PageResult<HrmEmployeeDto>> GetEmployeeOptionsAsync(Guid orgId, HrmEmployeeOptionQuery input)
    {
        Validate(input);
        var (pageIndex, pageSize) = Normalize(input);
        var keyword = input.Keyword?.Trim();
        var includeLeft = input.IncludeLeft == true;
        RefAsync<int> total = 0;
        var rows = await db.Queryable<SEmployee>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(!includeLeft, x => x.State == 1)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Name.Contains(keyword!) || x.EmployeeNo.Contains(keyword!))
            .OrderBy(x => x.EmployeeNo)
            .OrderBy(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        var items = await MapEmployeesAsync(orgId, rows);
        return new(items, total.Value, pageIndex, pageSize);
    }

    public async Task<List<HrmDepartmentDto>> GetDepartmentsAsync(Guid orgId)
    {
        var rows = await db.Queryable<SDepartment>()
            .Where(x => x.OrgId == orgId && x.Enabled)
            .OrderBy(x => x.Sort)
            .OrderBy(x => x.Code)
            .ToListAsync();
        return rows.Select(x => new HrmDepartmentDto { Id = x.Id, Code = x.Code, Name = x.Name, ParentId = x.ParentId }).ToList();
    }

    public async Task<PageResult<HrmAssignmentDto>> GetAssignmentsAsync(Guid orgId, Guid employeeId, HrmAssignmentQuery input)
    {
        Validate(input);
        var (pageIndex, pageSize) = Normalize(input);
        var status = NormalizeAssignmentStatus(input.Status);
        if (!await db.Queryable<SEmployee>().AnyAsync(x => x.OrgId == orgId && x.Id == employeeId))
            throw new UserFriendlyException("员工不存在。");
        RefAsync<int> total = 0;
        var rows = await db.Queryable<HrmAssignment>()
            .Where(x => x.OrgId == orgId && x.EmployeeId == employeeId)
            .WhereIF(status != null, x => x.Status == status!)
            .OrderByDescending(x => x.EffectiveFrom)
            .OrderByDescending(x => x.CreatedAt)
            .OrderBy(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        var names = await LoadNamesAsync(orgId, rows.Select(x => x.CreatedBy).Distinct().ToList());
        var items = rows.Select(x => ToAssignmentDto(x, names.GetValueOrDefault(x.CreatedBy))).ToList();
        return new(items, total.Value, pageIndex, pageSize);
    }

    public async Task<HrmCommandResult> SaveAssignmentAsync(Guid orgId, Guid actorUserId, SaveHrmAssignmentInput input)
    {
        Validate(input);
        if (input.CommandId == Guid.Empty)
            throw new UserFriendlyException("命令不能为空。");
        if (input.EffectiveFrom == default)
            throw new UserFriendlyException("任职生效日期不能为空。");
        var effectiveFrom = ToUtcDate(input.EffectiveFrom);
        var effectiveTo = input.EffectiveTo.HasValue ? ToUtcDate(input.EffectiveTo.Value) : (DateTime?)null;
        if (effectiveTo.HasValue && effectiveTo.Value < effectiveFrom)
            throw new UserFriendlyException("任职结束日期不能早于生效日期。");
        var jobTitle = Optional(input.JobTitle);
        var changeReason = Optional(input.ChangeReason);
        var action = input.Id.HasValue ? HrmActions.Update : HrmActions.Create;
        var contentHash = Hash("assignment", action, input.Id, input.EmployeeId, input.DeptId, jobTitle,
            effectiveFrom, effectiveTo, changeReason);

        var ownsTransaction = !unitOfWork.IsActive;
        if (ownsTransaction) await unitOfWork.BeginAsync();
        try
        {
            var replay = await FindReplayAsync(orgId, input.CommandId);
            if (replay != null)
            {
                EnsureSameCommand(replay, HrmCommandTargets.Assignment, action, contentHash, actorUserId, input.Id);
                if (ownsTransaction) await unitOfWork.CommitAsync();
                return new HrmCommandResult { Id = replay.TargetId, Revision = await ReadAssignmentRevisionAsync(orgId, replay.TargetId), Status = HrmAssignmentStatuses.Draft, Replayed = true };
            }

            var employee = await db.Queryable<SEmployee>().Where(x => x.OrgId == orgId && x.Id == input.EmployeeId).FirstAsync()
                ?? throw new UserFriendlyException("员工不存在。");
            if (employee.State != 1)
                throw new UserFriendlyException("离职员工不能登记任职。");
            var dept = await db.Queryable<SDepartment>().Where(x => x.OrgId == orgId && x.Id == input.DeptId && x.Enabled).FirstAsync()
                ?? throw new UserFriendlyException("部门不存在或已停用。");
            var now = DateTime.UtcNow;

            if (action == HrmActions.Create)
            {
                var assignment = new HrmAssignment(IdGenerator.New())
                {
                    OrgId = orgId, EmployeeId = employee.Id, UserId = employee.UserId, DeptId = dept.Id, DeptName = dept.Name,
                    JobTitle = jobTitle, EffectiveFrom = effectiveFrom, EffectiveTo = effectiveTo, ChangeReason = changeReason,
                    Status = HrmAssignmentStatuses.Draft, Revision = 1, CreatedBy = actorUserId, CreatedAt = now
                };
                await db.Insertable(assignment).ExecuteCommandAsync();
                await InsertCommandAsync(orgId, input.CommandId, HrmCommandTargets.Assignment, assignment.Id, action, contentHash, actorUserId, now);
                if (ownsTransaction) await unitOfWork.CommitAsync();
                return new HrmCommandResult { Id = assignment.Id, Revision = assignment.Revision, Status = assignment.Status, Replayed = false };
            }

            if (!input.Id.HasValue || input.ExpectedRevision < 1)
                throw new UserFriendlyException("编辑任职记录必须提供当前版本号。");
            var existing = await db.Queryable<HrmAssignment>().Where(x => x.OrgId == orgId && x.Id == input.Id.Value).FirstAsync()
                ?? throw new UserFriendlyException("任职记录不存在。");
            if (existing.EmployeeId != input.EmployeeId)
                throw new UserFriendlyException("任职记录不能更换员工。");
            if (existing.Status != HrmAssignmentStatuses.Draft)
                throw new UserFriendlyException("只有草稿状态的任职记录可以修改。");
            var changed = await db.Updateable<HrmAssignment>().SetColumns(x => new HrmAssignment
            {
                DeptId = dept.Id, DeptName = dept.Name, JobTitle = jobTitle, EffectiveFrom = effectiveFrom, EffectiveTo = effectiveTo,
                ChangeReason = changeReason, Revision = x.Revision + 1, UpdatedBy = actorUserId, UpdatedAt = now
            }).Where(x => x.OrgId == orgId && x.Id == existing.Id && x.Revision == input.ExpectedRevision && x.Status == HrmAssignmentStatuses.Draft)
                .ExecuteCommandAsync();
            if (changed != 1)
            {
                var raced = await FindReplayAsync(orgId, input.CommandId);
                if (raced == null) throw new UserFriendlyException("任职记录已被修改，请刷新后重试。");
                EnsureSameCommand(raced, HrmCommandTargets.Assignment, action, contentHash, actorUserId, existing.Id);
                if (ownsTransaction) await unitOfWork.CommitAsync();
                return new HrmCommandResult { Id = raced.TargetId, Revision = await ReadAssignmentRevisionAsync(orgId, raced.TargetId), Status = HrmAssignmentStatuses.Draft, Replayed = true };
            }
            await InsertCommandAsync(orgId, input.CommandId, HrmCommandTargets.Assignment, existing.Id, action, contentHash, actorUserId, now);
            if (ownsTransaction) await unitOfWork.CommitAsync();
            return new HrmCommandResult { Id = existing.Id, Revision = input.ExpectedRevision + 1, Status = HrmAssignmentStatuses.Draft, Replayed = false };
        }
        catch
        {
            if (ownsTransaction) await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<HrmCommandResult> ActivateAssignmentAsync(Guid orgId, Guid actorUserId, Guid id, ActivateHrmAssignmentInput input)
    {
        Validate(input);
        if (input.CommandId == Guid.Empty)
            throw new UserFriendlyException("命令不能为空。");
        if (input.ExpectedRevision < 1)
            throw new UserFriendlyException("生效任职记录必须提供当前版本号。");
        var contentHash = Hash("assignment", HrmActions.Activate, id, input.ExpectedRevision);

        var ownsTransaction = !unitOfWork.IsActive;
        if (ownsTransaction) await unitOfWork.BeginAsync();
        try
        {
            var replay = await FindReplayAsync(orgId, input.CommandId);
            if (replay != null)
            {
                EnsureSameCommand(replay, HrmCommandTargets.Assignment, HrmActions.Activate, contentHash, actorUserId, id);
                if (ownsTransaction) await unitOfWork.CommitAsync();
                return new HrmCommandResult { Id = replay.TargetId, Revision = await ReadAssignmentRevisionAsync(orgId, replay.TargetId), Status = HrmAssignmentStatuses.Active, Replayed = true };
            }

            var assignment = await db.Queryable<HrmAssignment>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync()
                ?? throw new UserFriendlyException("任职记录不存在。");
            if (assignment.Status != HrmAssignmentStatuses.Draft)
                throw new UserFriendlyException("只有草稿状态的任职记录可以生效。");
            var now = DateTime.UtcNow;
            await db.Updateable<HrmAssignment>().SetColumns(x => new HrmAssignment
            {
                Status = HrmAssignmentStatuses.History, EffectiveTo = assignment.EffectiveFrom.AddDays(-1),
                Revision = x.Revision + 1, UpdatedBy = actorUserId, UpdatedAt = now
            }).Where(x => x.OrgId == orgId && x.EmployeeId == assignment.EmployeeId && x.Status == HrmAssignmentStatuses.Active)
                .ExecuteCommandAsync();
            var changed = await db.Updateable<HrmAssignment>().SetColumns(x => new HrmAssignment
            {
                Status = HrmAssignmentStatuses.Active, Revision = x.Revision + 1, UpdatedBy = actorUserId, UpdatedAt = now
            }).Where(x => x.OrgId == orgId && x.Id == id && x.Revision == input.ExpectedRevision && x.Status == HrmAssignmentStatuses.Draft)
                .ExecuteCommandAsync();
            if (changed != 1)
            {
                var raced = await FindReplayAsync(orgId, input.CommandId);
                if (raced == null) throw new UserFriendlyException("任职记录已被修改，请刷新后重试。");
                EnsureSameCommand(raced, HrmCommandTargets.Assignment, HrmActions.Activate, contentHash, actorUserId, id);
                if (ownsTransaction) await unitOfWork.CommitAsync();
                return new HrmCommandResult { Id = raced.TargetId, Revision = await ReadAssignmentRevisionAsync(orgId, raced.TargetId), Status = HrmAssignmentStatuses.Active, Replayed = true };
            }
            await InsertCommandAsync(orgId, input.CommandId, HrmCommandTargets.Assignment, id, HrmActions.Activate, contentHash, actorUserId, now);
            if (ownsTransaction) await unitOfWork.CommitAsync();
            return new HrmCommandResult { Id = id, Revision = input.ExpectedRevision + 1, Status = HrmAssignmentStatuses.Active, Replayed = false };
        }
        catch
        {
            if (ownsTransaction) await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<HrmContractDto>> GetContractsAsync(Guid orgId, Guid employeeId, HrmContractQuery input)
    {
        Validate(input);
        var (pageIndex, pageSize) = Normalize(input);
        var status = NormalizeContractStatus(input.Status);
        var contractType = NormalizeContractType(input.ContractType);
        var keyword = input.Keyword?.Trim();
        if (!await db.Queryable<SEmployee>().AnyAsync(x => x.OrgId == orgId && x.Id == employeeId))
            throw new UserFriendlyException("员工不存在。");
        RefAsync<int> total = 0;
        var rows = await db.Queryable<HrmContract>()
            .Where(x => x.OrgId == orgId && x.EmployeeId == employeeId)
            .WhereIF(status != null, x => x.Status == status!)
            .WhereIF(contractType != null, x => x.ContractType == contractType!)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.ContractNo.Contains(keyword!))
            .OrderByDescending(x => x.StartDate)
            .OrderByDescending(x => x.CreatedAt)
            .OrderBy(x => x.Id)
            .ToPageListAsync(pageIndex, pageSize, total);
        var items = await MapContractsAsync(orgId, rows);
        return new(items, total.Value, pageIndex, pageSize);
    }

    public async Task<HrmContractDto?> GetContractAsync(Guid orgId, Guid id)
    {
        var contract = await db.Queryable<HrmContract>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (contract == null) return null;
        return (await MapContractsAsync(orgId, [contract])).Single();
    }

    public async Task<HrmCommandResult> SaveContractAsync(Guid orgId, Guid actorUserId, SaveHrmContractInput input)
    {
        Validate(input);
        if (input.CommandId == Guid.Empty)
            throw new UserFriendlyException("命令不能为空。");
        if (string.IsNullOrWhiteSpace(input.ContractNo))
            throw new UserFriendlyException("合同编号不能为空。");
        if (input.StartDate == default)
            throw new UserFriendlyException("合同开始日期不能为空。");
        var contractNo = input.ContractNo.Trim();
        if (contractNo.Length > 50)
            throw new UserFriendlyException("合同编号过长。");
        var contractType = string.IsNullOrWhiteSpace(input.ContractType) ? HrmContractTypes.FixedTerm : input.ContractType.Trim();
        if (!HrmContractTypes.All.Contains(contractType))
            throw new UserFriendlyException("合同类型不正确。");
        var startDate = ToUtcDate(input.StartDate);
        var endDate = input.EndDate.HasValue ? ToUtcDate(input.EndDate.Value) : (DateTime?)null;
        var signedDate = input.SignedDate.HasValue ? ToUtcDate(input.SignedDate.Value) : (DateTime?)null;
        if (endDate.HasValue && endDate.Value < startDate)
            throw new UserFriendlyException("合同结束日期不能早于开始日期。");
        var attachments = (input.Attachments ?? []).OrderBy(x => x.SortOrder).ThenBy(x => x.FileId).ToList();
        if (attachments.Count > MaxAttachments)
            throw new UserFriendlyException($"附件不能超过 {MaxAttachments} 个。");
        if (attachments.Select(x => x.SortOrder).Distinct().Count() != attachments.Count)
            throw new UserFriendlyException("附件排序不能重复。");
        if (attachments.Select(x => x.FileId).Distinct().Count() != attachments.Count)
            throw new UserFriendlyException("附件不能重复。");

        var action = input.Id.HasValue ? HrmActions.Update : HrmActions.Create;
        var contentHash = Hash("contract", action, input.Id, input.EmployeeId, contractNo, contractType, startDate, endDate, signedDate,
            string.Join(',', attachments.Select(x => $"{x.FileId}:{x.SortOrder}")));

        var ownsTransaction = !unitOfWork.IsActive;
        if (ownsTransaction) await unitOfWork.BeginAsync();
        try
        {
            var replay = await FindReplayAsync(orgId, input.CommandId);
            if (replay != null)
            {
                EnsureSameCommand(replay, HrmCommandTargets.Contract, action, contentHash, actorUserId, input.Id);
                var replayContract = await db.Queryable<HrmContract>().Where(x => x.OrgId == orgId && x.Id == replay.TargetId).FirstAsync();
                if (ownsTransaction) await unitOfWork.CommitAsync();
                return new HrmCommandResult { Id = replay.TargetId, Revision = replayContract?.Revision ?? 0, Status = replayContract?.Status, Replayed = true };
            }

            var employee = await db.Queryable<SEmployee>().Where(x => x.OrgId == orgId && x.Id == input.EmployeeId).FirstAsync()
                ?? throw new UserFriendlyException("员工不存在。");
            await EnsureAttachmentsAsync(orgId, actorUserId, attachments);
            var now = DateTime.UtcNow;

            if (action == HrmActions.Create)
            {
                if (await db.Queryable<HrmContract>().AnyAsync(x => x.OrgId == orgId && x.ContractNo == contractNo))
                    throw new UserFriendlyException("合同编号已存在。");
                var contract = new HrmContract(IdGenerator.New())
                {
                    OrgId = orgId, EmployeeId = employee.Id, UserId = employee.UserId, ContractNo = contractNo,
                    ContractType = contractType, StartDate = startDate, EndDate = endDate, SignedDate = signedDate,
                    Status = HrmContractStatuses.Draft, Revision = 1, CreatedBy = actorUserId, CreatedAt = now
                };
                await db.Insertable(contract).ExecuteCommandAsync();
                await ReplaceAttachmentsAsync(orgId, contract.Id, attachments);
                await InsertCommandAsync(orgId, input.CommandId, HrmCommandTargets.Contract, contract.Id, action, contentHash, actorUserId, now);
                if (ownsTransaction) await unitOfWork.CommitAsync();
                return new HrmCommandResult { Id = contract.Id, Revision = contract.Revision, Status = contract.Status, Replayed = false };
            }

            if (!input.Id.HasValue || input.ExpectedRevision < 1)
                throw new UserFriendlyException("编辑合同必须提供当前版本号。");
            var existing = await db.Queryable<HrmContract>().Where(x => x.OrgId == orgId && x.Id == input.Id.Value).FirstAsync()
                ?? throw new UserFriendlyException("合同不存在。");
            if (existing.EmployeeId != input.EmployeeId)
                throw new UserFriendlyException("合同不能更换员工。");
            if (existing.Status != HrmContractStatuses.Draft)
                throw new UserFriendlyException("只有草稿状态的合同可以修改。");
            if (await db.Queryable<HrmContract>().AnyAsync(x => x.OrgId == orgId && x.ContractNo == contractNo && x.Id != existing.Id))
                throw new UserFriendlyException("合同编号已存在。");
            var changed = await db.Updateable<HrmContract>().SetColumns(x => new HrmContract
            {
                ContractNo = contractNo, ContractType = contractType, StartDate = startDate, EndDate = endDate, SignedDate = signedDate,
                Revision = x.Revision + 1, UpdatedBy = actorUserId, UpdatedAt = now
            }).Where(x => x.OrgId == orgId && x.Id == existing.Id && x.Revision == input.ExpectedRevision && x.Status == HrmContractStatuses.Draft)
                .ExecuteCommandAsync();
            if (changed != 1)
            {
                var raced = await FindReplayAsync(orgId, input.CommandId);
                if (raced == null) throw new UserFriendlyException("合同已被修改，请刷新后重试。");
                EnsureSameCommand(raced, HrmCommandTargets.Contract, action, contentHash, actorUserId, existing.Id);
                var racedContract = await db.Queryable<HrmContract>().Where(x => x.OrgId == orgId && x.Id == raced.TargetId).FirstAsync();
                if (ownsTransaction) await unitOfWork.CommitAsync();
                return new HrmCommandResult { Id = raced.TargetId, Revision = racedContract?.Revision ?? 0, Status = racedContract?.Status, Replayed = true };
            }
            await ReplaceAttachmentsAsync(orgId, existing.Id, attachments);
            await InsertCommandAsync(orgId, input.CommandId, HrmCommandTargets.Contract, existing.Id, action, contentHash, actorUserId, now);
            if (ownsTransaction) await unitOfWork.CommitAsync();
            return new HrmCommandResult { Id = existing.Id, Revision = input.ExpectedRevision + 1, Status = HrmContractStatuses.Draft, Replayed = false };
        }
        catch
        {
            if (ownsTransaction) await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<HrmCommandResult> ActivateContractAsync(Guid orgId, Guid actorUserId, Guid id, ChangeHrmContractStatusInput input)
    {
        Validate(input);
        if (input.CommandId == Guid.Empty)
            throw new UserFriendlyException("命令不能为空。");
        if (input.ExpectedRevision < 1)
            throw new UserFriendlyException("生效合同必须提供当前版本号。");
        var contentHash = Hash("contract", HrmActions.Activate, id, input.ExpectedRevision);

        var ownsTransaction = !unitOfWork.IsActive;
        if (ownsTransaction) await unitOfWork.BeginAsync();
        try
        {
            var replay = await FindReplayAsync(orgId, input.CommandId);
            if (replay != null)
            {
                EnsureSameCommand(replay, HrmCommandTargets.Contract, HrmActions.Activate, contentHash, actorUserId, id);
                var replayed = await db.Queryable<HrmContract>().Where(x => x.OrgId == orgId && x.Id == replay.TargetId).FirstAsync();
                if (ownsTransaction) await unitOfWork.CommitAsync();
                return new HrmCommandResult { Id = replay.TargetId, Revision = replayed?.Revision ?? 0, Status = replayed?.Status, Replayed = true };
            }

            var contract = await db.Queryable<HrmContract>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync()
                ?? throw new UserFriendlyException("合同不存在。");
            if (contract.Status != HrmContractStatuses.Draft)
                throw new UserFriendlyException("只有草稿状态的合同可以生效。");
            if (contract.EndDate.HasValue && contract.EndDate.Value < DateTime.UtcNow.Date)
                throw new UserFriendlyException("合同已过结束日期，不能生效。");
            if (await db.Queryable<HrmContract>().AnyAsync(x =>
                    x.OrgId == orgId && x.EmployeeId == contract.EmployeeId && x.Status == HrmContractStatuses.Active))
                throw new UserFriendlyException("该员工已有生效中的合同，请先终止原合同。");
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<HrmContract>().SetColumns(x => new HrmContract
            {
                Status = HrmContractStatuses.Active, Revision = x.Revision + 1, UpdatedBy = actorUserId, UpdatedAt = now
            }).Where(x => x.OrgId == orgId && x.Id == id && x.Revision == input.ExpectedRevision && x.Status == HrmContractStatuses.Draft)
                .ExecuteCommandAsync();
            if (changed != 1)
            {
                var raced = await FindReplayAsync(orgId, input.CommandId);
                if (raced == null) throw new UserFriendlyException("合同已被修改，请刷新后重试。");
                EnsureSameCommand(raced, HrmCommandTargets.Contract, HrmActions.Activate, contentHash, actorUserId, id);
                var racedContract = await db.Queryable<HrmContract>().Where(x => x.OrgId == orgId && x.Id == raced.TargetId).FirstAsync();
                if (ownsTransaction) await unitOfWork.CommitAsync();
                return new HrmCommandResult { Id = raced.TargetId, Revision = racedContract?.Revision ?? 0, Status = racedContract?.Status, Replayed = true };
            }
            await InsertCommandAsync(orgId, input.CommandId, HrmCommandTargets.Contract, id, HrmActions.Activate, contentHash, actorUserId, now);
            if (ownsTransaction) await unitOfWork.CommitAsync();
            return new HrmCommandResult { Id = id, Revision = input.ExpectedRevision + 1, Status = HrmContractStatuses.Active, Replayed = false };
        }
        catch
        {
            if (ownsTransaction) await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<HrmCommandResult> TerminateContractAsync(Guid orgId, Guid actorUserId, Guid id, ChangeHrmContractStatusInput input)
    {
        Validate(input);
        if (input.CommandId == Guid.Empty)
            throw new UserFriendlyException("命令不能为空。");
        if (input.ExpectedRevision < 1)
            throw new UserFriendlyException("终止合同必须提供当前版本号。");
        var contentHash = Hash("contract", HrmActions.Terminate, id, input.ExpectedRevision);

        var ownsTransaction = !unitOfWork.IsActive;
        if (ownsTransaction) await unitOfWork.BeginAsync();
        try
        {
            var replay = await FindReplayAsync(orgId, input.CommandId);
            if (replay != null)
            {
                EnsureSameCommand(replay, HrmCommandTargets.Contract, HrmActions.Terminate, contentHash, actorUserId, id);
                var replayed = await db.Queryable<HrmContract>().Where(x => x.OrgId == orgId && x.Id == replay.TargetId).FirstAsync();
                if (ownsTransaction) await unitOfWork.CommitAsync();
                return new HrmCommandResult { Id = replay.TargetId, Revision = replayed?.Revision ?? 0, Status = replayed?.Status, Replayed = true };
            }

            var contract = await db.Queryable<HrmContract>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync()
                ?? throw new UserFriendlyException("合同不存在。");
            if (contract.Status != HrmContractStatuses.Active)
                throw new UserFriendlyException("只有生效中的合同可以终止。");
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<HrmContract>().SetColumns(x => new HrmContract
            {
                Status = HrmContractStatuses.Terminated, Revision = x.Revision + 1, UpdatedBy = actorUserId, UpdatedAt = now
            }).Where(x => x.OrgId == orgId && x.Id == id && x.Revision == input.ExpectedRevision && x.Status == HrmContractStatuses.Active)
                .ExecuteCommandAsync();
            if (changed != 1)
            {
                var raced = await FindReplayAsync(orgId, input.CommandId);
                if (raced == null) throw new UserFriendlyException("合同已被修改，请刷新后重试。");
                EnsureSameCommand(raced, HrmCommandTargets.Contract, HrmActions.Terminate, contentHash, actorUserId, id);
                var racedContract = await db.Queryable<HrmContract>().Where(x => x.OrgId == orgId && x.Id == raced.TargetId).FirstAsync();
                if (ownsTransaction) await unitOfWork.CommitAsync();
                return new HrmCommandResult { Id = raced.TargetId, Revision = racedContract?.Revision ?? 0, Status = racedContract?.Status, Replayed = true };
            }
            await InsertCommandAsync(orgId, input.CommandId, HrmCommandTargets.Contract, id, HrmActions.Terminate, contentHash, actorUserId, now);
            if (ownsTransaction) await unitOfWork.CommitAsync();
            return new HrmCommandResult { Id = id, Revision = input.ExpectedRevision + 1, Status = HrmContractStatuses.Terminated, Replayed = false };
        }
        catch
        {
            if (ownsTransaction) await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task ReplaceAttachmentsAsync(Guid orgId, Guid contractId, List<HrmAttachmentInput> attachments)
    {
        await db.Deleteable<HrmContractAttachment>().Where(x => x.OrgId == orgId && x.ContractId == contractId).ExecuteCommandAsync();
        if (attachments.Count == 0) return;
        var fileIds = attachments.Select(x => x.FileId).ToList();
        var files = await db.Queryable<FileStorage>().Where(x => fileIds.Contains(x.Id)).ToListAsync();
        var byId = files.ToDictionary(x => x.Id);
        var rows = new List<HrmContractAttachment>(attachments.Count);
        for (var index = 0; index < attachments.Count; index++)
        {
            var file = byId[attachments[index].FileId];
            rows.Add(new HrmContractAttachment(IdGenerator.New())
            {
                OrgId = orgId, ContractId = contractId, FileId = file.Id, FileName = file.OriginalName,
                FileSize = file.FileSize, SortOrder = index
            });
        }
        await db.Insertable(rows).ExecuteCommandAsync();
    }

    private async Task EnsureAttachmentsAsync(Guid orgId, Guid actorUserId, List<HrmAttachmentInput> attachments)
    {
        if (attachments.Count == 0) return;
        var fileIds = attachments.Select(x => x.FileId).Distinct().ToList();
        if (fileIds.Any(x => x == Guid.Empty))
            throw new UserFriendlyException("附件文件不能为空。");
        var files = await db.Queryable<FileStorage>().Where(x => fileIds.Contains(x.Id)).ToListAsync();
        if (files.Count != fileIds.Count)
            throw new UserFriendlyException("附件文件不存在。");
        if (files.Any(x => !x.IsPublic && x.CreatedBy != actorUserId))
            throw new UserFriendlyException("没有使用该附件的权限。");
    }

    private async Task<HrmCommand?> FindReplayAsync(Guid orgId, Guid commandId) =>
        await db.Queryable<HrmCommand>().Where(x => x.OrgId == orgId && x.CommandId == commandId).FirstAsync();

    private static void EnsureSameCommand(HrmCommand replay, string targetType, string action, string contentHash, Guid actorUserId, Guid? expectedTargetId)
    {
        if (replay.TargetType != targetType || replay.Action != action || replay.ContentHash != contentHash
            || replay.CreatedBy != actorUserId || (expectedTargetId.HasValue && replay.TargetId != expectedTargetId.Value))
            throw new UserFriendlyException("同一命令不能用于不同内容。");
    }

    private async Task InsertCommandAsync(Guid orgId, Guid commandId, string targetType, Guid targetId, string action, string contentHash, Guid actorUserId, DateTime now)
    {
        await db.Insertable(new HrmCommand(IdGenerator.New())
        {
            OrgId = orgId, CommandId = commandId, TargetType = targetType, TargetId = targetId,
            Action = action, ContentHash = contentHash, CreatedBy = actorUserId, CreatedAt = now
        }).ExecuteCommandAsync();
    }

    private async Task<int> ReadAssignmentRevisionAsync(Guid orgId, Guid id) =>
        await db.Queryable<HrmAssignment>().Where(x => x.OrgId == orgId && x.Id == id).Select(x => x.Revision).FirstAsync();

    private async Task<List<HrmContractDto>> MapContractsAsync(Guid orgId, List<HrmContract> contracts)
    {
        if (contracts.Count == 0) return [];
        var contractIds = contracts.Select(x => x.Id).ToList();
        var employeeIds = contracts.Select(x => x.EmployeeId).Distinct().ToList();
        var employees = await db.Queryable<SEmployee>().Where(x => x.OrgId == orgId && employeeIds.Contains(x.Id)).ToListAsync();
        var employeeById = employees.GroupBy(x => x.Id).ToDictionary(x => x.Key, x => x.First());
        var attachments = await db.Queryable<HrmContractAttachment>()
            .Where(x => contractIds.Contains(x.ContractId)).OrderBy(x => x.SortOrder).ToListAsync();
        var attachmentsByContract = attachments.GroupBy(x => x.ContractId).ToDictionary(x => x.Key, x => x.ToList());
        var names = await LoadNamesAsync(orgId, contracts.Select(x => x.CreatedBy).Distinct().ToList());
        return contracts.Select(contract =>
        {
            var employee = employeeById.GetValueOrDefault(contract.EmployeeId);
            var rows = attachmentsByContract.GetValueOrDefault(contract.Id) ?? [];
            return new HrmContractDto
            {
                Id = contract.Id, EmployeeId = contract.EmployeeId,
                EmployeeNo = employee?.EmployeeNo ?? string.Empty, EmployeeName = employee?.Name ?? string.Empty,
                ContractNo = contract.ContractNo, ContractType = contract.ContractType, StartDate = contract.StartDate,
                EndDate = contract.EndDate, SignedDate = contract.SignedDate, Status = contract.Status,
                Revision = contract.Revision, AttachmentCount = rows.Count,
                Attachments = rows.Select(x => new HrmContractAttachmentDto
                {
                    FileId = x.FileId, FileName = x.FileName, FileSize = x.FileSize, SortOrder = x.SortOrder
                }).ToList(),
                CreatedBy = contract.CreatedBy, CreatedByName = names.GetValueOrDefault(contract.CreatedBy),
                CreatedAt = contract.CreatedAt, UpdatedAt = contract.UpdatedAt
            };
        }).ToList();
    }

    private async Task<List<HrmEmployeeDto>> MapEmployeesAsync(Guid orgId, List<SEmployee> employees)
    {
        if (employees.Count == 0) return [];
        var deptIds = employees.Select(x => x.DeptId).Distinct().ToList();
        var departments = await db.Queryable<SDepartment>().Where(x => x.OrgId == orgId && deptIds.Contains(x.Id)).ToListAsync();
        var deptNames = departments.GroupBy(x => x.Id).ToDictionary(x => x.Key, x => x.First().Name);
        return employees.Select(x => new HrmEmployeeDto
        {
            Id = x.Id, UserId = x.UserId, EmployeeNo = x.EmployeeNo, Name = x.Name, DeptId = x.DeptId,
            DeptName = deptNames.GetValueOrDefault(x.DeptId), JobTitle = x.JobTitle, State = x.State,
            JoinedAt = x.JoinedAt, LeftAt = x.LeftAt
        }).ToList();
    }

    private async Task<Dictionary<Guid, string>> LoadNamesAsync(Guid orgId, List<Guid> userIds)
    {
        if (userIds.Count == 0) return [];
        var employees = await db.Queryable<SEmployee>().Where(x => x.OrgId == orgId && userIds.Contains(x.UserId))
            .Select(x => new { x.UserId, x.Name }).ToListAsync();
        return employees.GroupBy(x => x.UserId).ToDictionary(x => x.Key, x => x.First().Name);
    }

    private static HrmAssignmentDto ToAssignmentDto(HrmAssignment assignment, string? createdByName) => new()
    {
        Id = assignment.Id, EmployeeId = assignment.EmployeeId, DeptId = assignment.DeptId, DeptName = assignment.DeptName,
        JobTitle = assignment.JobTitle, EffectiveFrom = assignment.EffectiveFrom, EffectiveTo = assignment.EffectiveTo,
        ChangeReason = assignment.ChangeReason, Status = assignment.Status, Revision = assignment.Revision,
        CreatedBy = assignment.CreatedBy, CreatedByName = createdByName, CreatedAt = assignment.CreatedAt,
        UpdatedAt = assignment.UpdatedAt
    };

    private static string? NormalizeAssignmentStatus(string? status)
    {
        if (string.IsNullOrWhiteSpace(status)) return null;
        var value = status.Trim().ToLowerInvariant();
        if (value is HrmAssignmentStatuses.Draft or HrmAssignmentStatuses.Active or HrmAssignmentStatuses.History) return value;
        throw new UserFriendlyException("状态不正确。");
    }

    private static string? NormalizeContractStatus(string? status)
    {
        if (string.IsNullOrWhiteSpace(status)) return null;
        var value = status.Trim().ToLowerInvariant();
        if (value is HrmContractStatuses.Draft or HrmContractStatuses.Active or HrmContractStatuses.Terminated) return value;
        throw new UserFriendlyException("状态不正确。");
    }

    private static string? NormalizeContractType(string? contractType)
    {
        if (string.IsNullOrWhiteSpace(contractType)) return null;
        var value = contractType.Trim().ToLowerInvariant();
        if (HrmContractTypes.All.Contains(value)) return value;
        throw new UserFriendlyException("合同类型不正确。");
    }

    private static DateTime ToUtcDate(DateTime value) =>
        DateTime.SpecifyKind(value.Date, DateTimeKind.Utc);

    private static (int PageIndex, int PageSize) Normalize(PageRequest input) =>
        (input.PageIndex < 1 ? 1 : input.PageIndex, input.PageSize < 1 ? 20 : Math.Min(input.PageSize, 1000));

    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string Hash(params object?[] parts)
    {
        var text = string.Join('|', parts.Select(part => part switch
        {
            null => "-",
            DateTime date => date.ToUniversalTime().ToString("O"),
            Guid id => id.ToString("N"),
            _ => part.ToString()
        }));
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text))).ToLowerInvariant();
    }

    private static void Validate(object input)
    {
        var results = new List<ValidationResult>();
        if (!Validator.TryValidateObject(input, new ValidationContext(input), results, true))
            throw new UserFriendlyException(results[0].ErrorMessage!);
    }
}
