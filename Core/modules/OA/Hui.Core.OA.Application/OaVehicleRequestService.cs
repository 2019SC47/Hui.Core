using Hui.Core.Identifiers;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

public sealed class OaVehicleRequestService(
    ISqlSugarClient db,
    OaRequestWorkflowBridge workflowBridge) : ITransientDependency
{
    public async Task<List<OaVehicleOptionDto>> GetOptionsAsync(Guid userId)
    {
        var employee = await GetEmployeeAsync(userId);
        return await db.Queryable<OaVehicle>()
            .Where(x => x.OrgId == employee.OrgId && x.Enabled)
            .OrderBy(x => x.PlateNo)
            .Select(x => new OaVehicleOptionDto
            {
                Id = x.Id,
                PlateNo = x.PlateNo,
                Name = x.Name,
                Capacity = x.Capacity
            }).ToListAsync();
    }

    public async Task<PageResult<OaVehicleRequestDto>> GetListAsync(Guid userId, OaVehicleRequestQuery input)
    {
        RefAsync<int> total = 0;
        var rows = await db.Queryable<OaVehicleRequest, OaVehicle>((request, vehicle) =>
                new object[] { JoinType.Left, request.VehicleId == vehicle.Id })
            .Where((request, vehicle) => request.ApplicantUserId == userId)
            .WhereIF(input.Status.HasValue, (request, vehicle) => request.Status == input.Status)
            .OrderBy((request, vehicle) => request.CreatedAt, OrderByType.Desc)
            .Select((request, vehicle) => new OaVehicleRequestDto
            {
                Id = request.Id,
                RequestNo = request.RequestNo,
                VehicleId = request.VehicleId,
                VehiclePlateNo = vehicle.PlateNo,
                VehicleName = vehicle.Name,
                StartAt = request.StartAt,
                EndAt = request.EndAt,
                Destination = request.Destination,
                PassengerCount = request.PassengerCount,
                Purpose = request.Purpose,
                BookingId = request.BookingId,
                Status = request.Status,
                WorkflowInstanceId = request.WorkflowInstanceId,
                SubmittedAt = request.SubmittedAt,
                ApprovedAt = request.ApprovedAt,
                CanceledAt = request.CanceledAt,
                Revision = request.Revision,
                CreatedAt = request.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OaVehicleRequestDto?> GetAsync(Guid userId, Guid id) =>
        await db.Queryable<OaVehicleRequest, OaVehicle>((request, vehicle) =>
                new object[] { JoinType.Left, request.VehicleId == vehicle.Id })
            .Where((request, vehicle) => request.Id == id && request.ApplicantUserId == userId)
            .Select((request, vehicle) => new OaVehicleRequestDto
            {
                Id = request.Id,
                RequestNo = request.RequestNo,
                VehicleId = request.VehicleId,
                VehiclePlateNo = vehicle.PlateNo,
                VehicleName = vehicle.Name,
                StartAt = request.StartAt,
                EndAt = request.EndAt,
                Destination = request.Destination,
                PassengerCount = request.PassengerCount,
                Purpose = request.Purpose,
                BookingId = request.BookingId,
                Status = request.Status,
                WorkflowInstanceId = request.WorkflowInstanceId,
                SubmittedAt = request.SubmittedAt,
                ApprovedAt = request.ApprovedAt,
                CanceledAt = request.CanceledAt,
                Revision = request.Revision,
                CreatedAt = request.CreatedAt
            }).FirstAsync();

    public async Task<Guid> SaveAsync(Guid userId, SaveOaVehicleRequestInput input)
    {
        Validate(input);
        var employee = await GetEmployeeAsync(userId);
        if (input.VehicleId.HasValue)
        {
            var vehicle = await db.Queryable<OaVehicle>()
                .Where(x => x.Id == input.VehicleId.Value && x.OrgId == employee.OrgId && x.Enabled)
                .FirstAsync() ?? throw new UserFriendlyException("意向车辆不存在、不属于当前组织或已停用。");
            if (vehicle.Capacity < input.PassengerCount)
                throw new UserFriendlyException("意向车辆核载人数不足。");
        }

        var destination = input.Destination.Trim();
        var purpose = input.Purpose.Trim();
        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            var changed = await db.Updateable<OaVehicleRequest>()
                .SetColumns(x => new OaVehicleRequest
                {
                    VehicleId = input.VehicleId,
                    StartAt = input.StartAt,
                    EndAt = input.EndAt,
                    Destination = destination,
                    PassengerCount = input.PassengerCount,
                    Purpose = purpose,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == input.Id.Value && x.ApplicantUserId == userId && x.OrgId == employee.OrgId &&
                            (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected) &&
                            x.BookingId == null && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("用车申请不存在、状态不可编辑或版本已变化。");
            return input.Id.Value;
        }

        var id = IdGenerator.New();
        await db.Insertable(new OaVehicleRequest
        {
            Id = id,
            OrgId = employee.OrgId,
            RequestNo = BuildRequestNo(id, now),
            ApplicantUserId = userId,
            EmployeeId = employee.Id,
            DepartmentId = employee.DeptId,
            VehicleId = input.VehicleId,
            StartAt = input.StartAt,
            EndAt = input.EndAt,
            Destination = destination,
            PassengerCount = input.PassengerCount,
            Purpose = purpose,
            Status = OaRequestStatuses.Draft,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<Guid> SubmitAsync(Guid userId, Guid id, SubmitOaVehicleRequestInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("提交命令ID不能为空。");
        var request = await db.Queryable<OaVehicleRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync() ?? throw new UserFriendlyException("用车申请不存在。");
        if (request.Status is OaRequestStatuses.Draft or OaRequestStatuses.Rejected && request.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("用车申请已被其他人修改，请刷新后重试。");
        return await workflowBridge.StartAsync(
            OaWorkflowBizTypes.Vehicle,
            id,
            userId,
            request.OrgId,
            input.CommandId);
    }

    public async Task CancelAsync(Guid userId, Guid id)
    {
        var row = await db.Queryable<OaVehicleRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == userId)
            .FirstAsync() ?? throw new UserFriendlyException("用车申请不存在。");
        if (row.BookingId.HasValue) throw new UserFriendlyException("已派车的申请不能由申请人撤销。");
        if (row.Status is OaRequestStatuses.Draft or OaRequestStatuses.Rejected)
        {
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<OaVehicleRequest>()
                .SetColumns(x => new OaVehicleRequest
                {
                    Status = OaRequestStatuses.Canceled,
                    CanceledAt = now,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id && x.ApplicantUserId == userId &&
                            (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected) && x.BookingId == null)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("用车申请状态已变化，请刷新后重试。");
            return;
        }
        if (row.Status != OaRequestStatuses.Pending || !row.WorkflowInstanceId.HasValue)
            throw new UserFriendlyException("当前用车申请状态不能撤销。");
        await workflowBridge.CancelAsync(row.WorkflowInstanceId.Value, userId);
    }

    private async Task<SEmployee> GetEmployeeAsync(Guid userId) =>
        await db.Queryable<SEmployee>()
            .Where(x => x.UserId == userId && x.State == 1)
            .FirstAsync() ?? throw new UserFriendlyException("当前用户未绑定有效员工档案。");

    private static void Validate(SaveOaVehicleRequestInput input)
    {
        if (input.EndAt <= input.StartAt) throw new UserFriendlyException("用车结束时间必须晚于开始时间。");
        if (input.PassengerCount <= 0) throw new UserFriendlyException("乘车人数必须大于零。");
        if (string.IsNullOrWhiteSpace(input.Destination)) throw new UserFriendlyException("目的地不能为空。");
        if (string.IsNullOrWhiteSpace(input.Purpose)) throw new UserFriendlyException("用车事由不能为空。");
    }

    private static string BuildRequestNo(Guid id, DateTime now) =>
        $"OAVEH{now:yyyyMMdd}{id:N}"[..24].ToUpperInvariant();
}
