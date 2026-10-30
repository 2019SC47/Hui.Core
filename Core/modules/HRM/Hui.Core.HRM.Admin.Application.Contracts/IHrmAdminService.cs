using Hui.Core.Paging;

namespace Hui.Core.HRM.Admin;

public interface IHrmAdminService
{
    Task<PageResult<HrmEmployeeDto>> GetEmployeesAsync(Guid orgId, HrmEmployeeQuery input);
    Task<HrmEmployeeDetailDto?> GetEmployeeAsync(Guid orgId, Guid id);
    Task<PageResult<HrmEmployeeDto>> GetEmployeeOptionsAsync(Guid orgId, HrmEmployeeOptionQuery input);
    Task<List<HrmDepartmentDto>> GetDepartmentsAsync(Guid orgId);

    Task<PageResult<HrmAssignmentDto>> GetAssignmentsAsync(Guid orgId, Guid employeeId, HrmAssignmentQuery input);
    Task<HrmCommandResult> SaveAssignmentAsync(Guid orgId, Guid actorUserId, SaveHrmAssignmentInput input);
    Task<HrmCommandResult> ActivateAssignmentAsync(Guid orgId, Guid actorUserId, Guid id, ActivateHrmAssignmentInput input);

    Task<PageResult<HrmContractDto>> GetContractsAsync(Guid orgId, Guid employeeId, HrmContractQuery input);
    Task<HrmContractDto?> GetContractAsync(Guid orgId, Guid id);
    Task<HrmCommandResult> SaveContractAsync(Guid orgId, Guid actorUserId, SaveHrmContractInput input);
    Task<HrmCommandResult> ActivateContractAsync(Guid orgId, Guid actorUserId, Guid id, ChangeHrmContractStatusInput input);
    Task<HrmCommandResult> TerminateContractAsync(Guid orgId, Guid actorUserId, Guid id, ChangeHrmContractStatusInput input);
}
