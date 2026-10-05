using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.School.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.School.Admin;

public sealed class SchoolDormitoryAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public Task<PageResult<SchoolDormitoryBuildingDto>> GetBuildingsAsync(SchoolDormitoryBuildingAdminQuery input) =>
        PageAsync(db.Queryable<SchoolDormitoryBuilding>()
            .InnerJoin<SchoolCampus>((building, campus) => building.CampusId == campus.Id)
            .WhereIF(input.SchoolId.HasValue, (building, campus) => building.SchoolId == input.SchoolId.Value)
            .WhereIF(input.CampusId.HasValue, (building, campus) => building.CampusId == input.CampusId.Value)
            .WhereIF(input.Enabled.HasValue, (building, campus) => building.Enabled == input.Enabled.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (building, campus) => building.Code.Contains(input.Keyword!.Trim()) || building.Name.Contains(input.Keyword!.Trim()))
            .OrderBy((building, campus) => building.Code)
            .Select((building, campus) => new SchoolDormitoryBuildingDto
            {
                Id = building.Id, SchoolId = building.SchoolId, CampusId = building.CampusId, CampusName = campus.Name,
                Code = building.Code, Name = building.Name, GenderLimit = building.GenderLimit,
                Enabled = building.Enabled, CreatedAt = building.CreatedAt, UpdatedAt = building.UpdatedAt
            }), input);

    public Task<PageResult<SchoolDormitoryBuildingOptionDto>> GetBuildingOptionsAsync(SchoolDormitoryBuildingAdminQuery input) =>
        PageAsync(db.Queryable<SchoolDormitoryBuilding>()
            .WhereIF(input.Id.HasValue, x => x.Id == input.Id.Value)
            .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
            .WhereIF(input.CampusId.HasValue, x => x.CampusId == input.CampusId.Value)
            .WhereIF(!input.Id.HasValue, x => x.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Code.Contains(input.Keyword!.Trim()) || x.Name.Contains(input.Keyword!.Trim()))
            .OrderBy(x => x.Code)
            .Select(x => new SchoolDormitoryBuildingOptionDto
            {
                Id = x.Id, SchoolId = x.SchoolId, CampusId = x.CampusId, Code = x.Code, Name = x.Name
            }), input);

    public async Task<Guid> SaveBuildingAsync(SaveSchoolDormitoryBuildingInput input)
    {
        var campus = await db.Queryable<SchoolCampus>().Where(x => x.Id == input.CampusId && x.SchoolId == input.SchoolId).FirstAsync();
        if (campus == null) throw new UserFriendlyException("校区不存在或不属于当前学校。");
        var id = input.Id ?? IdGenerator.New();
        var code = NormalizeCode(input.Code);
        var exists = input.Id.HasValue && await db.Queryable<SchoolDormitoryBuilding>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("宿舍楼不存在。");
        if (await db.Queryable<SchoolDormitoryBuilding>().AnyAsync(x => x.Id != id && x.SchoolId == input.SchoolId && x.Code == code))
            throw new UserFriendlyException("当前学校下宿舍楼编码已存在。");

        var entity = new SchoolDormitoryBuilding
        {
            Id = id, SchoolId = input.SchoolId, CampusId = input.CampusId, Code = code,
            Name = Require(input.Name, "宿舍楼名称不能为空。"), GenderLimit = NormalizeGender(input.GenderLimit), Enabled = input.Enabled
        };
        if (!exists) { entity.CreatedAt = DateTime.UtcNow; await db.Insertable(entity).ExecuteCommandAsync(); }
        else { entity.UpdatedAt = DateTime.UtcNow; await db.Updateable(entity).Where(x => x.Id == id).ExecuteCommandAsync(); }
        return id;
    }

    public Task<PageResult<SchoolDormitoryRoomDto>> GetRoomsAsync(SchoolDormitoryRoomAdminQuery input) =>
        PageAsync(db.Queryable<SchoolDormitoryRoom>()
            .InnerJoin<SchoolDormitoryBuilding>((room, building) => room.BuildingId == building.Id)
            .WhereIF(input.SchoolId.HasValue, (room, building) => room.SchoolId == input.SchoolId.Value)
            .WhereIF(input.BuildingId.HasValue, (room, building) => room.BuildingId == input.BuildingId.Value)
            .WhereIF(input.Enabled.HasValue, (room, building) => room.Enabled == input.Enabled.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (room, building) => room.RoomNo.Contains(input.Keyword!.Trim()) || room.Name.Contains(input.Keyword!.Trim()))
            .OrderBy((room, building) => room.Floor).OrderBy((room, building) => room.RoomNo)
            .Select((room, building) => new SchoolDormitoryRoomDto
            {
                Id = room.Id, SchoolId = room.SchoolId, BuildingId = room.BuildingId, BuildingName = building.Name,
                RoomNo = room.RoomNo, Name = room.Name, Floor = room.Floor, GenderLimit = room.GenderLimit,
                Enabled = room.Enabled, CreatedAt = room.CreatedAt, UpdatedAt = room.UpdatedAt
            }), input);

    public Task<PageResult<SchoolDormitoryRoomOptionDto>> GetRoomOptionsAsync(SchoolDormitoryRoomAdminQuery input) =>
        PageAsync(db.Queryable<SchoolDormitoryRoom>()
            .InnerJoin<SchoolDormitoryBuilding>((room, building) => room.BuildingId == building.Id)
            .WhereIF(input.Id.HasValue, (room, building) => room.Id == input.Id.Value)
            .WhereIF(input.SchoolId.HasValue, (room, building) => room.SchoolId == input.SchoolId.Value)
            .WhereIF(input.BuildingId.HasValue, (room, building) => room.BuildingId == input.BuildingId.Value)
            .WhereIF(!input.Id.HasValue, (room, building) => room.Enabled && building.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (room, building) =>
                room.RoomNo.Contains(input.Keyword!.Trim()) || room.Name.Contains(input.Keyword!.Trim()) || building.Name.Contains(input.Keyword!.Trim()))
            .OrderBy((room, building) => building.Code)
            .OrderBy((room, building) => room.Floor)
            .OrderBy((room, building) => room.RoomNo)
            .Select((room, building) => new SchoolDormitoryRoomOptionDto
            {
                Id = room.Id, SchoolId = room.SchoolId, BuildingId = room.BuildingId,
                BuildingName = building.Name, RoomNo = room.RoomNo, Name = room.Name
            }), input);

    public async Task<Guid> SaveRoomAsync(SaveSchoolDormitoryRoomInput input)
    {
        var building = await db.Queryable<SchoolDormitoryBuilding>().Where(x => x.Id == input.BuildingId && x.SchoolId == input.SchoolId).FirstAsync();
        if (building == null) throw new UserFriendlyException("宿舍楼不存在或不属于当前学校。");
        var id = input.Id ?? IdGenerator.New();
        var roomNo = Require(input.RoomNo, "房间号不能为空。");
        var exists = input.Id.HasValue && await db.Queryable<SchoolDormitoryRoom>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("宿舍房间不存在。");
        if (await db.Queryable<SchoolDormitoryRoom>().AnyAsync(x => x.Id != id && x.BuildingId == input.BuildingId && x.RoomNo == roomNo))
            throw new UserFriendlyException("当前宿舍楼下房间号已存在。");

        var entity = new SchoolDormitoryRoom
        {
            Id = id, SchoolId = input.SchoolId, BuildingId = input.BuildingId, RoomNo = roomNo,
            Name = Require(input.Name, "房间名称不能为空。"), Floor = input.Floor,
            GenderLimit = NormalizeGender(input.GenderLimit), Enabled = input.Enabled
        };
        if (!exists) { entity.CreatedAt = DateTime.UtcNow; await db.Insertable(entity).ExecuteCommandAsync(); }
        else { entity.UpdatedAt = DateTime.UtcNow; await db.Updateable(entity).Where(x => x.Id == id).ExecuteCommandAsync(); }
        return id;
    }

    public async Task<PageResult<SchoolDormitoryBedDto>> GetBedsAsync(SchoolDormitoryBedAdminQuery input)
    {
        var occupiedIds = input.AvailableOnly == true
            ? await db.Queryable<SchoolDormitoryAssignment>().Where(x => x.Status == "ACTIVE").Select(x => x.BedId).ToListAsync()
            : [];
        var query = db.Queryable<SchoolDormitoryBed>()
            .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
            .WhereIF(input.RoomId.HasValue, x => x.RoomId == input.RoomId.Value)
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
            .WhereIF(input.AvailableOnly == true, x => !occupiedIds.Contains(x.Id))
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.BedNo.Contains(input.Keyword!.Trim()))
            .OrderBy(x => x.BedNo);
        RefAsync<int> total = 0;
        var beds = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        var bedIds = beds.Select(x => x.Id).ToList();
        List<Guid> occupied = bedIds.Count == 0 ? [] : await db.Queryable<SchoolDormitoryAssignment>()
            .Where(x => x.Status == "ACTIVE" && bedIds.Contains(x.BedId)).Select(x => x.BedId).ToListAsync();
        var occupiedSet = occupied.ToHashSet();
        var roomIds = beds.Select(x => x.RoomId).Distinct().ToList();
        var rooms = roomIds.Count == 0 ? [] : await db.Queryable<SchoolDormitoryRoom>().Where(x => roomIds.Contains(x.Id)).ToListAsync();
        var buildingIds = rooms.Select(x => x.BuildingId).Distinct().ToList();
        var buildings = buildingIds.Count == 0 ? [] : await db.Queryable<SchoolDormitoryBuilding>().Where(x => buildingIds.Contains(x.Id)).ToListAsync();
        var roomMap = rooms.ToDictionary(x => x.Id);
        var buildingMap = buildings.ToDictionary(x => x.Id);
        return new PageResult<SchoolDormitoryBedDto>(beds.Select(x => new SchoolDormitoryBedDto
        {
            Id = x.Id, SchoolId = x.SchoolId, RoomId = x.RoomId, BedNo = x.BedNo, Enabled = x.Enabled,
            BuildingId = roomMap.TryGetValue(x.RoomId, out var room) ? room.BuildingId : Guid.Empty,
            BuildingName = roomMap.TryGetValue(x.RoomId, out room) && buildingMap.TryGetValue(room.BuildingId, out var building) ? building.Name : string.Empty,
            RoomNo = roomMap.TryGetValue(x.RoomId, out room) ? room.RoomNo : string.Empty,
            Occupied = occupiedSet.Contains(x.Id), CreatedAt = x.CreatedAt, UpdatedAt = x.UpdatedAt
        }).ToList(), total.Value, input.PageIndex, input.PageSize);
    }

    public Task<PageResult<SchoolDormitoryBedOptionDto>> GetBedOptionsAsync(SchoolDormitoryBedAdminQuery input) =>
        PageAsync(db.Queryable<SchoolDormitoryBed>()
            .InnerJoin<SchoolDormitoryRoom>((bed, room) => bed.RoomId == room.Id)
            .InnerJoin<SchoolDormitoryBuilding>((bed, room, building) => room.BuildingId == building.Id)
            .WhereIF(input.Id.HasValue, (bed, room, building) => bed.Id == input.Id.Value)
            .WhereIF(input.SchoolId.HasValue, (bed, room, building) => bed.SchoolId == input.SchoolId.Value)
            .WhereIF(input.RoomId.HasValue, (bed, room, building) => bed.RoomId == input.RoomId.Value)
            .WhereIF(!input.Id.HasValue, (bed, room, building) => bed.Enabled && room.Enabled && building.Enabled)
            .WhereIF(input.AvailableOnly == true, (bed, room, building) =>
                !SqlFunc.Subqueryable<SchoolDormitoryAssignment>()
                    .Where(assignment => assignment.BedId == bed.Id && assignment.Status == "ACTIVE").Any())
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (bed, room, building) =>
                bed.BedNo.Contains(input.Keyword!.Trim()) || room.RoomNo.Contains(input.Keyword!.Trim()) || building.Name.Contains(input.Keyword!.Trim()))
            .OrderBy((bed, room, building) => building.Code)
            .OrderBy((bed, room, building) => room.RoomNo)
            .OrderBy((bed, room, building) => bed.BedNo)
            .Select((bed, room, building) => new SchoolDormitoryBedOptionDto
            {
                Id = bed.Id, SchoolId = bed.SchoolId, BuildingId = building.Id, RoomId = room.Id,
                BuildingName = building.Name, RoomNo = room.RoomNo, BedNo = bed.BedNo
            }), input);

    public async Task<Guid> SaveBedAsync(SaveSchoolDormitoryBedInput input)
    {
        if (!await db.Queryable<SchoolDormitoryRoom>().AnyAsync(x => x.Id == input.RoomId && x.SchoolId == input.SchoolId))
            throw new UserFriendlyException("宿舍房间不存在或不属于当前学校。");
        var id = input.Id ?? IdGenerator.New();
        var bedNo = Require(input.BedNo, "床位号不能为空。");
        var exists = input.Id.HasValue && await db.Queryable<SchoolDormitoryBed>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("床位不存在。");
        if (await db.Queryable<SchoolDormitoryBed>().AnyAsync(x => x.Id != id && x.RoomId == input.RoomId && x.BedNo == bedNo))
            throw new UserFriendlyException("当前房间下床位号已存在。");
        var entity = new SchoolDormitoryBed { Id = id, SchoolId = input.SchoolId, RoomId = input.RoomId, BedNo = bedNo, Enabled = input.Enabled };
        if (!exists) { entity.CreatedAt = DateTime.UtcNow; await db.Insertable(entity).ExecuteCommandAsync(); }
        else { entity.UpdatedAt = DateTime.UtcNow; await db.Updateable(entity).Where(x => x.Id == id).ExecuteCommandAsync(); }
        return id;
    }

    public async Task<PageResult<SchoolDormitoryAssignmentDto>> GetAssignmentsAsync(SchoolDormitoryAssignmentAdminQuery input)
    {
        var query = db.Queryable<SchoolDormitoryAssignment>()
            .InnerJoin<SchoolStudent>((a, s) => a.StudentId == s.Id)
            .InnerJoin<SchoolDormitoryBed>((a, s, b) => a.BedId == b.Id)
            .InnerJoin<SchoolDormitoryRoom>((a, s, b, r) => b.RoomId == r.Id)
            .InnerJoin<SchoolDormitoryBuilding>((a, s, b, r, d) => r.BuildingId == d.Id)
            .WhereIF(input.SchoolId.HasValue, (a, s, b, r, d) => a.SchoolId == input.SchoolId.Value)
            .WhereIF(input.StudentId.HasValue, (a, s, b, r, d) => a.StudentId == input.StudentId.Value)
            .WhereIF(input.BuildingId.HasValue, (a, s, b, r, d) => d.Id == input.BuildingId.Value)
            .WhereIF(input.RoomId.HasValue, (a, s, b, r, d) => r.Id == input.RoomId.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Status), (a, s, b, r, d) => a.Status == input.Status!.Trim().ToUpper())
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (a, s, b, r, d) => s.StudentNo.Contains(input.Keyword!.Trim()) || s.Name.Contains(input.Keyword!.Trim()))
            .OrderBy((a, s, b, r, d) => a.CheckInDate, OrderByType.Desc)
            .Select((a, s, b, r, d) => new SchoolDormitoryAssignmentDto
            {
                Id = a.Id, SchoolId = a.SchoolId, StudentId = a.StudentId, StudentNo = s.StudentNo, StudentName = s.Name,
                BedId = a.BedId, BuildingName = d.Name, RoomNo = r.RoomNo, BedNo = b.BedNo,
                CheckInDate = a.CheckInDate, CheckOutDate = a.CheckOutDate, Status = a.Status,
                Remark = a.Remark, CheckOutRemark = a.CheckOutRemark, CreatedAt = a.CreatedAt, UpdatedAt = a.UpdatedAt
            });
        return await PageAsync(query, input);
    }

    public async Task<Guid> AssignAsync(AssignSchoolDormitoryInput input)
    {
        var student = await db.Queryable<SchoolStudent>().Where(x => x.Id == input.StudentId && x.SchoolId == input.SchoolId && x.Enabled).FirstAsync();
        if (student == null) throw new UserFriendlyException("学生不存在、已停用或不属于当前学校。");
        var bed = await GetBedContextAsync(input.SchoolId, input.BedId);
        EnsureGender(student.Gender, bed.RoomGender, bed.BuildingGender);
        if (await db.Queryable<SchoolDormitoryAssignment>().AnyAsync(x => x.StudentId == input.StudentId && x.Status == "ACTIVE"))
            throw new UserFriendlyException("该学生已有在住宿舍，请使用调宿。");
        if (await db.Queryable<SchoolDormitoryAssignment>().AnyAsync(x => x.BedId == input.BedId && x.Status == "ACTIVE"))
            throw new UserFriendlyException("该床位已被占用。");

        var id = IdGenerator.New();
        await db.Insertable(new SchoolDormitoryAssignment
        {
            Id = id, SchoolId = input.SchoolId, StudentId = input.StudentId, BedId = input.BedId,
            CheckInDate = input.CheckInDate, Status = "ACTIVE", Remark = Optional(input.Remark), CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<Guid> TransferAsync(TransferSchoolDormitoryInput input)
    {
        var current = await db.Queryable<SchoolDormitoryAssignment>().Where(x => x.Id == input.AssignmentId && x.Status == "ACTIVE").FirstAsync();
        if (current == null) throw new UserFriendlyException("当前入住记录不存在或已退宿。");
        if (current.BedId == input.NewBedId) throw new UserFriendlyException("新床位不能与当前床位相同。");
        if (input.TransferDate < current.CheckInDate) throw new UserFriendlyException("调宿日期不能早于入住日期。");
        var student = await db.Queryable<SchoolStudent>().Where(x => x.Id == current.StudentId).FirstAsync();
        if (student == null) throw new UserFriendlyException("学生不存在。");
        var bed = await GetBedContextAsync(current.SchoolId, input.NewBedId);
        EnsureGender(student.Gender, bed.RoomGender, bed.BuildingGender);
        if (await db.Queryable<SchoolDormitoryAssignment>().AnyAsync(x => x.BedId == input.NewBedId && x.Status == "ACTIVE"))
            throw new UserFriendlyException("新床位已被占用。");

        await unitOfWork.BeginAsync();
        try
        {
            await db.Updateable<SchoolDormitoryAssignment>()
                .SetColumns(x => new SchoolDormitoryAssignment { Status = "TRANSFERRED", CheckOutDate = input.TransferDate, CheckOutRemark = input.Remark, UpdatedAt = DateTime.UtcNow })
                .Where(x => x.Id == current.Id).ExecuteCommandAsync();
            var id = IdGenerator.New();
            await db.Insertable(new SchoolDormitoryAssignment
            {
                Id = id, SchoolId = current.SchoolId, StudentId = current.StudentId, BedId = input.NewBedId,
                CheckInDate = input.TransferDate, Status = "ACTIVE", Remark = Optional(input.Remark), CreatedAt = DateTime.UtcNow
            }).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    public async Task CheckoutAsync(CheckoutSchoolDormitoryInput input)
    {
        var current = await db.Queryable<SchoolDormitoryAssignment>().Where(x => x.Id == input.AssignmentId && x.Status == "ACTIVE").FirstAsync();
        if (current == null) throw new UserFriendlyException("当前入住记录不存在或已退宿。");
        if (input.CheckOutDate < current.CheckInDate) throw new UserFriendlyException("退宿日期不能早于入住日期。");
        await db.Updateable<SchoolDormitoryAssignment>()
            .SetColumns(x => new SchoolDormitoryAssignment { Status = "CHECKED_OUT", CheckOutDate = input.CheckOutDate, CheckOutRemark = input.Remark, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == current.Id).ExecuteCommandAsync();
    }

    public async Task DeleteBuildingAsync(Guid id)
    {
        if (await db.Queryable<SchoolDormitoryRoom>().AnyAsync(x => x.BuildingId == id)) throw new UserFriendlyException("宿舍楼下已有房间，不能删除。");
        await db.Deleteable<SchoolDormitoryBuilding>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public async Task DeleteRoomAsync(Guid id)
    {
        if (await db.Queryable<SchoolDormitoryBed>().AnyAsync(x => x.RoomId == id)) throw new UserFriendlyException("房间下已有床位，不能删除。");
        await db.Deleteable<SchoolDormitoryRoom>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public async Task DeleteBedAsync(Guid id)
    {
        if (await db.Queryable<SchoolDormitoryAssignment>().AnyAsync(x => x.BedId == id)) throw new UserFriendlyException("床位已有住宿历史，不能删除，可改为停用。");
        await db.Deleteable<SchoolDormitoryBed>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    private async Task<(string RoomGender, string BuildingGender)> GetBedContextAsync(Guid schoolId, Guid bedId)
    {
        var row = await db.Queryable<SchoolDormitoryBed>()
            .InnerJoin<SchoolDormitoryRoom>((b, r) => b.RoomId == r.Id)
            .InnerJoin<SchoolDormitoryBuilding>((b, r, d) => r.BuildingId == d.Id)
            .Where((b, r, d) => b.Id == bedId && b.SchoolId == schoolId && b.Enabled && r.Enabled && d.Enabled)
            .Select((b, r, d) => new { RoomGender = r.GenderLimit, BuildingGender = d.GenderLimit })
            .FirstAsync();
        if (row == null) throw new UserFriendlyException("床位不存在、已停用或不属于当前学校。");
        return (row.RoomGender, row.BuildingGender);
    }

    private static void EnsureGender(string? gender, string roomGender, string buildingGender)
    {
        if (string.IsNullOrWhiteSpace(gender)) return;
        var normalized = gender.Trim().ToUpperInvariant() switch
        {
            "M" or "男" => "MALE",
            "F" or "女" => "FEMALE",
            var value => value
        };
        if ((roomGender != "MIXED" && roomGender != normalized) || (buildingGender != "MIXED" && buildingGender != normalized))
            throw new UserFriendlyException("学生性别与宿舍楼或房间限制不匹配。");
    }

    private async Task<PageResult<TDto>> PageAsync<TDto>(ISugarQueryable<TDto> query, PageRequest input)
    {
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<TDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    private static string NormalizeCode(string value) => Require(value, "编码不能为空。").ToUpperInvariant();
    private static string NormalizeGender(string value)
    {
        var gender = Require(value, "性别限制不能为空。").ToUpperInvariant();
        if (gender is not ("MALE" or "FEMALE" or "MIXED")) throw new UserFriendlyException("性别限制只允许 MALE / FEMALE / MIXED。");
        return gender;
    }
    private static string Require(string value, string message) => string.IsNullOrWhiteSpace(value) ? throw new UserFriendlyException(message) : value.Trim();
    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
