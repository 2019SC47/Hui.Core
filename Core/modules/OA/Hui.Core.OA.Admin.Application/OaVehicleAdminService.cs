using Hui.Core.Identifiers;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA.Admin;

public sealed class OaVehicleAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<OaVehicleAdminDto>> GetVehiclesAsync(Guid orgId, OaVehicleAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<OaVehicle>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.PlateNo.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.PlateNo)
            .Select(x => new OaVehicleAdminDto
            {
                Id = x.Id,
                PlateNo = x.PlateNo,
                Name = x.Name,
                Capacity = x.Capacity,
                Enabled = x.Enabled,
                Revision = x.Revision,
                CreatedAt = x.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveVehicleAsync(Guid orgId, Guid userId, SaveOaVehicleInput input)
    {
        var plateNo = input.PlateNo.Trim().ToUpperInvariant();
        var name = input.Name.Trim();
        if (string.IsNullOrWhiteSpace(plateNo) || string.IsNullOrWhiteSpace(name))
            throw new UserFriendlyException("车牌号和车辆名称不能为空。");
        if (input.Capacity <= 0) throw new UserFriendlyException("核载人数必须大于零。");

        var id = input.Id ?? IdGenerator.New();
        if (await db.Queryable<OaVehicle>().AnyAsync(x => x.Id != id && x.OrgId == orgId && x.PlateNo == plateNo))
            throw new UserFriendlyException("车牌号已存在。");

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            if (input.Id.HasValue)
            {
                var current = await db.Queryable<OaVehicle>()
                    .Where(x => x.Id == id && x.OrgId == orgId)
                    .TranLock(DbLockType.Wait)
                    .FirstAsync() ?? throw new UserFriendlyException("车辆不存在。");
                if (current.Revision != input.ExpectedRevision)
                    throw new UserFriendlyException("车辆已被其他人修改，请刷新后重试。");

                var hasHeldBooking = await db.Queryable<OaResourceBooking>().AnyAsync(x =>
                    x.OrgId == orgId && x.ResourceType == "vehicle" && x.ResourceId == id && x.Status == OaResourceBookingStatuses.Held);
                if (hasHeldBooking && (!input.Enabled || current.Capacity != input.Capacity))
                    throw new UserFriendlyException("车辆存在未结束派车，不能停用或修改核载人数。");

                var changed = await db.Updateable<OaVehicle>()
                    .SetColumns(x => new OaVehicle
                    {
                        PlateNo = plateNo,
                        Name = name,
                        Capacity = input.Capacity,
                        Enabled = input.Enabled,
                        Revision = x.Revision + 1,
                        UpdatedBy = userId,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id && x.OrgId == orgId && x.Revision == input.ExpectedRevision)
                    .ExecuteCommandAsync();
                if (changed != 1) throw new UserFriendlyException("车辆已被其他人修改，请刷新后重试。");
            }
            else
            {
                await db.Insertable(new OaVehicle
                {
                    Id = id,
                    OrgId = orgId,
                    PlateNo = plateNo,
                    Name = name,
                    Capacity = input.Capacity,
                    Enabled = input.Enabled,
                    CreatedBy = userId,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<OaVehicleRequestAdminDto>> GetRequestsAsync(Guid orgId, OaVehicleRequestAdminQuery input)
    {
        if (input.From.HasValue && input.To.HasValue && input.To <= input.From)
            throw new UserFriendlyException("查询结束时间必须晚于开始时间。");
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<OaVehicleRequest, SEmployee, OaVehicle>((request, applicant, vehicle) =>
                new object[]
                {
                    JoinType.Inner, request.EmployeeId == applicant.Id,
                    JoinType.Left, request.VehicleId == vehicle.Id
                })
            .Where((request, applicant, vehicle) => request.OrgId == orgId)
            .WhereIF(input.Status.HasValue, (request, applicant, vehicle) => request.Status == input.Status)
            .WhereIF(input.From.HasValue, (request, applicant, vehicle) => request.EndAt > input.From)
            .WhereIF(input.To.HasValue, (request, applicant, vehicle) => request.StartAt < input.To)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (request, applicant, vehicle) =>
                request.RequestNo.Contains(keyword!) || request.Destination.Contains(keyword!) ||
                request.Purpose.Contains(keyword!) || applicant.Name.Contains(keyword!))
            .OrderBy((request, applicant, vehicle) => request.CreatedAt, OrderByType.Desc)
            .Select((request, applicant, vehicle) => new OaVehicleRequestAdminDto
            {
                Id = request.Id,
                RequestNo = request.RequestNo,
                ApplicantUserId = request.ApplicantUserId,
                ApplicantName = applicant.Name,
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

        await FillDispatchAsync(rows, orgId);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> DispatchAsync(Guid orgId, Guid userId, Guid requestId, DispatchOaVehicleInput input)
    {
        if (input.CommandId == Guid.Empty || input.VehicleId == Guid.Empty || input.DriverEmployeeId == Guid.Empty)
            throw new UserFriendlyException("派车命令ID、车辆和司机不能为空。");

        await unitOfWork.BeginAsync();
        try
        {
            var request = await db.Queryable<OaVehicleRequest>()
                .Where(x => x.Id == requestId && x.OrgId == orgId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("用车申请不存在。");

            var existing = await db.Queryable<OaVehicleDispatch>().Where(x => x.RequestId == requestId).FirstAsync();
            if (existing != null)
            {
                if (existing.AssignCommandId == input.CommandId) { await unitOfWork.CommitAsync(); return existing.Id; }
                throw new UserFriendlyException("该用车申请已经派车。");
            }
            if (request.Status != OaRequestStatuses.Approved || request.BookingId.HasValue || request.Revision != input.ExpectedRevision)
                throw new UserFriendlyException("用车申请未审批通过、已派车或版本已变化。");

            var vehicle = await db.Queryable<OaVehicle>()
                .Where(x => x.Id == input.VehicleId && x.OrgId == orgId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("车辆不存在。");
            if (!vehicle.Enabled) throw new UserFriendlyException("车辆已停用，不能派车。");
            if (vehicle.Capacity < request.PassengerCount) throw new UserFriendlyException("车辆核载人数不足。");
            if (!await db.Queryable<SEmployee>().AnyAsync(x => x.Id == input.DriverEmployeeId && x.OrgId == orgId && x.State == 1))
                throw new UserFriendlyException("司机不是当前组织有效员工。");
            if (await db.Queryable<OaVehicleDispatch>().AnyAsync(x => x.OrgId == orgId && x.AssignCommandId == input.CommandId))
                throw new UserFriendlyException("派车命令ID已用于其他申请。");

            var hasConflict = await db.Queryable<OaResourceBooking>().AnyAsync(x =>
                x.OrgId == orgId && x.ResourceType == "vehicle" && x.ResourceId == input.VehicleId &&
                x.Status == OaResourceBookingStatuses.Held && x.StartAt < request.EndAt && x.EndAt > request.StartAt);
            if (hasConflict) throw new UserFriendlyException("车辆在申请时间段内已被占用。");

            var now = DateTime.UtcNow;
            var bookingId = IdGenerator.New();
            var dispatchId = IdGenerator.New();
            await db.Insertable(new OaResourceBooking
            {
                Id = bookingId,
                OrgId = orgId,
                ResourceType = "vehicle",
                ResourceId = input.VehicleId,
                BizType = OaWorkflowBizTypes.Vehicle,
                BizId = requestId,
                StartAt = request.StartAt,
                EndAt = request.EndAt,
                Status = OaResourceBookingStatuses.Held,
                CreatedBy = userId,
                CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Insertable(new OaVehicleDispatch
            {
                Id = dispatchId,
                OrgId = orgId,
                RequestId = requestId,
                VehicleId = input.VehicleId,
                DriverEmployeeId = input.DriverEmployeeId,
                BookingId = bookingId,
                Status = OaVehicleDispatchStatuses.Assigned,
                AssignCommandId = input.CommandId,
                CreatedBy = userId,
                CreatedAt = now
            }).ExecuteCommandAsync();
            var changed = await db.Updateable<OaVehicleRequest>()
                .SetColumns(x => new OaVehicleRequest
                {
                    VehicleId = input.VehicleId,
                    BookingId = bookingId,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == requestId && x.OrgId == orgId && x.Status == OaRequestStatuses.Approved &&
                            x.BookingId == null && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("用车申请状态已变化，请刷新后重试。");

            await unitOfWork.CommitAsync();
            return dispatchId;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task DepartAsync(Guid orgId, Guid userId, Guid dispatchId, DepartOaVehicleInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("出车命令ID不能为空。");
        if (input.StartKm < 0) throw new UserFriendlyException("出车里程不能小于零。");
        await unitOfWork.BeginAsync();
        try
        {
            var row = await db.Queryable<OaVehicleDispatch>()
                .Where(x => x.Id == dispatchId && x.OrgId == orgId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("派车记录不存在。");
            if (row.DepartCommandId == input.CommandId) { await unitOfWork.CommitAsync(); return; }
            if (row.Revision != input.ExpectedRevision || row.Status != OaVehicleDispatchStatuses.Assigned)
                throw new UserFriendlyException("派车记录版本已变化或当前状态不能出车。");
            if (await db.Queryable<OaVehicleDispatch>().AnyAsync(x => x.Id != dispatchId && x.OrgId == orgId && x.DepartCommandId == input.CommandId))
                throw new UserFriendlyException("出车命令ID已用于其他派车记录。");

            var now = DateTime.UtcNow;
            var changed = await db.Updateable<OaVehicleDispatch>()
                .SetColumns(x => new OaVehicleDispatch
                {
                    Status = OaVehicleDispatchStatuses.Departed,
                    DepartedAt = now,
                    StartKm = input.StartKm,
                    DepartCommandId = input.CommandId,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == dispatchId && x.OrgId == orgId && x.Revision == input.ExpectedRevision &&
                            x.Status == OaVehicleDispatchStatuses.Assigned)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("派车记录状态已变化，请刷新后重试。");
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task ReturnAsync(Guid orgId, Guid userId, Guid dispatchId, ReturnOaVehicleInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("归车命令ID不能为空。");
        if (input.EndKm < 0) throw new UserFriendlyException("归车里程不能小于零。");
        await unitOfWork.BeginAsync();
        try
        {
            var row = await db.Queryable<OaVehicleDispatch>()
                .Where(x => x.Id == dispatchId && x.OrgId == orgId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("派车记录不存在。");
            if (row.ReturnCommandId == input.CommandId) { await unitOfWork.CommitAsync(); return; }
            if (row.Revision != input.ExpectedRevision || row.Status != OaVehicleDispatchStatuses.Departed)
                throw new UserFriendlyException("派车记录版本已变化或当前状态不能归车。");
            if (!row.StartKm.HasValue || input.EndKm < row.StartKm.Value)
                throw new UserFriendlyException("归车里程不能小于出车里程。");
            if (await db.Queryable<OaVehicleDispatch>().AnyAsync(x => x.Id != dispatchId && x.OrgId == orgId && x.ReturnCommandId == input.CommandId))
                throw new UserFriendlyException("归车命令ID已用于其他派车记录。");

            var now = DateTime.UtcNow;
            var changed = await db.Updateable<OaVehicleDispatch>()
                .SetColumns(x => new OaVehicleDispatch
                {
                    Status = OaVehicleDispatchStatuses.Returned,
                    ReturnedAt = now,
                    EndKm = input.EndKm,
                    ReturnCommandId = input.CommandId,
                    Revision = x.Revision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == dispatchId && x.OrgId == orgId && x.Revision == input.ExpectedRevision &&
                            x.Status == OaVehicleDispatchStatuses.Departed)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("派车记录状态已变化，请刷新后重试。");

            await db.Updateable<OaResourceBooking>()
                .SetColumns(x => new OaResourceBooking { Status = OaResourceBookingStatuses.Released, UpdatedAt = now })
                .Where(x => x.Id == row.BookingId && x.OrgId == orgId && x.Status == OaResourceBookingStatuses.Held)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task FillDispatchAsync(List<OaVehicleRequestAdminDto> rows, Guid orgId)
    {
        if (rows.Count == 0) return;
        var requestIds = rows.Select(x => x.Id).ToList();
        var dispatches = await db.Queryable<OaVehicleDispatch>()
            .Where(x => x.OrgId == orgId && requestIds.Contains(x.RequestId))
            .ToListAsync();
        if (dispatches.Count == 0) return;

        var vehicleIds = dispatches.Select(x => x.VehicleId).Distinct().ToList();
        var driverIds = dispatches.Select(x => x.DriverEmployeeId).Distinct().ToList();
        var vehicles = (await db.Queryable<OaVehicle>().Where(x => vehicleIds.Contains(x.Id)).ToListAsync()).ToDictionary(x => x.Id);
        var drivers = (await db.Queryable<SEmployee>().Where(x => driverIds.Contains(x.Id)).ToListAsync()).ToDictionary(x => x.Id);
        var dispatchMap = dispatches.ToDictionary(x => x.RequestId);
        foreach (var row in rows)
        {
            if (!dispatchMap.TryGetValue(row.Id, out var dispatch)) continue;
            row.DispatchId = dispatch.Id;
            row.AssignedVehicleId = dispatch.VehicleId;
            row.AssignedPlateNo = vehicles.GetValueOrDefault(dispatch.VehicleId)?.PlateNo;
            row.DriverEmployeeId = dispatch.DriverEmployeeId;
            row.DriverName = drivers.GetValueOrDefault(dispatch.DriverEmployeeId)?.Name;
            row.DispatchStatus = dispatch.Status;
            row.DepartedAt = dispatch.DepartedAt;
            row.ReturnedAt = dispatch.ReturnedAt;
            row.StartKm = dispatch.StartKm;
            row.EndKm = dispatch.EndKm;
            row.DispatchRevision = dispatch.Revision;
        }
    }
}
