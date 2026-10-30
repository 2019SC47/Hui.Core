using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.School.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.School.Admin;

public sealed class SchoolTeachingOperationAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<SchoolClassSessionDto>> GetSessionsAsync(SchoolClassSessionQuery input)
    {
        var page = await PageAsync(
            db.Queryable<SchoolClassSession>()
                .WhereIF(input.Id.HasValue, x => x.Id == input.Id.Value)
                .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
                .WhereIF(input.TermId.HasValue, x => x.TermId == input.TermId.Value)
                .WhereIF(input.TeachingClassId.HasValue, x => x.TeachingClassId == input.TeachingClassId.Value)
                .WhereIF(input.Date.HasValue, x => x.SessionDate == input.Date.Value)
                .WhereIF(!string.IsNullOrWhiteSpace(input.Status), x => x.Status == input.Status!.Trim().ToUpper())
                .OrderBy(x => x.SessionDate, OrderByType.Desc)
                .OrderBy(x => x.StartSection)
                .Select(x => new SchoolClassSessionDto
                {
                    Id = x.Id, SchoolId = x.SchoolId, TermId = x.TermId, TeachingClassId = x.TeachingClassId,
                    ScheduleId = x.ScheduleId, SessionDate = x.SessionDate, TeacherId = x.TeacherId,
                    ClassroomId = x.ClassroomId, StartSection = x.StartSection, EndSection = x.EndSection,
                    Status = x.Status, SourceType = x.SourceType, Topic = x.Topic
                }), input);

        if (page.Items.Count == 0) return page;
        var classIds = page.Items.Select(x => x.TeachingClassId).Distinct().ToList();
        var teacherIds = page.Items.Select(x => x.TeacherId).Distinct().ToList();
        var classroomIds = page.Items.Select(x => x.ClassroomId).Distinct().ToList();
        var classes = await db.Queryable<SchoolTeachingClass>().Where(x => classIds.Contains(x.Id)).ToListAsync();
        var teachers = await db.Queryable<SchoolTeacher>().Where(x => teacherIds.Contains(x.Id)).ToListAsync();
        var classrooms = await db.Queryable<SchoolClassroom>().Where(x => classroomIds.Contains(x.Id)).ToListAsync();
        var classMap = classes.ToDictionary(x => x.Id);
        var teacherMap = teachers.ToDictionary(x => x.Id);
        var classroomMap = classrooms.ToDictionary(x => x.Id);
        foreach (var item in page.Items)
        {
            if (classMap.TryGetValue(item.TeachingClassId, out var teachingClass))
            {
                item.TeachingClassCode = teachingClass.Code;
                item.TeachingClassName = teachingClass.Name;
            }
            if (teacherMap.TryGetValue(item.TeacherId, out var teacher))
            {
                item.TeacherNo = teacher.EmployeeNo;
                item.TeacherName = teacher.Name;
            }
            if (classroomMap.TryGetValue(item.ClassroomId, out var classroom))
            {
                item.ClassroomCode = classroom.RoomNo;
                item.ClassroomName = classroom.Name;
            }
        }
        return page;
    }

    public Task<PageResult<SchoolClassSessionOptionDto>> GetSessionOptionsAsync(SchoolClassSessionQuery input) => PageAsync(
        db.Queryable<SchoolClassSession>()
            .WhereIF(input.Id.HasValue, x => x.Id == input.Id.Value)
            .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
            .WhereIF(input.TermId.HasValue, x => x.TermId == input.TermId.Value)
            .WhereIF(input.TeachingClassId.HasValue, x => x.TeachingClassId == input.TeachingClassId.Value)
            .WhereIF(input.Date.HasValue, x => x.SessionDate == input.Date.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Status), x => x.Status == input.Status!.Trim().ToUpper())
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Topic != null && x.Topic.Contains(input.Keyword!.Trim()))
            .OrderBy(x => x.SessionDate, OrderByType.Desc)
            .OrderBy(x => x.StartSection)
            .Select(x => new SchoolClassSessionOptionDto
            {
                Id = x.Id, SchoolId = x.SchoolId, TermId = x.TermId, TeachingClassId = x.TeachingClassId,
                SessionDate = x.SessionDate, StartSection = x.StartSection, EndSection = x.EndSection, Topic = x.Topic
            }), input);

    public async Task<Guid> SaveSessionAsync(SaveSchoolClassSessionInput input)
    {
        if (input.EndSection < input.StartSection) throw new UserFriendlyException("结束节次不能早于开始节次。");
        var teachingClass = await db.Queryable<SchoolTeachingClass>().Where(x => x.Id == input.TeachingClassId).FirstAsync();
        if (teachingClass == null || teachingClass.SchoolId != input.SchoolId || teachingClass.TermId != input.TermId)
            throw new UserFriendlyException("教学班不存在或学校、学期不一致。");
        if (!await db.Queryable<SchoolTeacher>().AnyAsync(x => x.Id == input.TeacherId && x.SchoolId == input.SchoolId))
            throw new UserFriendlyException("教师不存在或不属于当前学校。");
        if (!await db.Queryable<SchoolClassroom>().AnyAsync(x => x.Id == input.ClassroomId && x.SchoolId == input.SchoolId))
            throw new UserFriendlyException("教室不存在或不属于当前学校。");
        if (input.ScheduleId.HasValue && !await db.Queryable<SchoolSchedule>().AnyAsync(x => x.Id == input.ScheduleId.Value && x.TeachingClassId == input.TeachingClassId))
            throw new UserFriendlyException("来源课表不存在或不属于当前教学班。");

        var id = input.Id ?? IdGenerator.New();
        await unitOfWork.BeginAsync();
        try
        {
            await LockTermAsync(input.SchoolId, input.TermId);
            var overlap = await db.Queryable<SchoolClassSession>()
                .Where(x => x.Id != id && x.TermId == input.TermId && x.SessionDate == input.SessionDate && x.Status != "CANCELLED")
                .Where(x => x.StartSection <= input.EndSection && x.EndSection >= input.StartSection)
                .ToListAsync();
            var conflict = GetSessionConflictMessage(
                overlap,
                input.TeacherId,
                input.ClassroomId,
                input.TeachingClassId,
                input.StartSection,
                input.EndSection);
            if (conflict != null) throw new UserFriendlyException(conflict);

            var exists = input.Id.HasValue && await db.Queryable<SchoolClassSession>().AnyAsync(x => x.Id == id);
            if (input.Id.HasValue && !exists) throw new UserFriendlyException("实际课次不存在。");
            var entity = new SchoolClassSession
            {
                Id = id, SchoolId = input.SchoolId, TermId = input.TermId, TeachingClassId = input.TeachingClassId,
                ScheduleId = input.ScheduleId, SessionDate = input.SessionDate, TeacherId = input.TeacherId,
                ClassroomId = input.ClassroomId, StartSection = input.StartSection, EndSection = input.EndSection,
                Status = Normalize(input.Status), SourceType = Normalize(input.SourceType), Topic = Optional(input.Topic)
            };
            if (!exists)
            {
                entity.CreatedAt = DateTime.UtcNow;
                await db.Insertable(entity).ExecuteCommandAsync();
            }
            else
            {
                entity.UpdatedAt = DateTime.UtcNow;
                await db.Updateable(entity).Where(x => x.Id == id).ExecuteCommandAsync();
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

    public async Task DeleteSessionAsync(Guid id)
    {
        if (await db.Queryable<SchoolAttendanceRecord>().AnyAsync(x => x.SessionId == id))
            throw new UserFriendlyException("课次已有考勤记录，不能删除，可改为取消状态。");
        await db.Deleteable<SchoolClassSession>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public async Task<int> GenerateSessionsAsync(GenerateSchoolClassSessionsInput input)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await LockTermAsync(input.SchoolId, input.TermId);
            var term = await db.Queryable<SchoolTerm>().Where(x => x.Id == input.TermId && x.SchoolId == input.SchoolId).FirstAsync();
            if (term == null) throw new UserFriendlyException("学期不存在或不属于当前学校。");

            var schedules = await db.Queryable<SchoolSchedule>()
                .Where(x => x.SchoolId == input.SchoolId && x.TermId == input.TermId)
                .WhereIF(input.TeachingClassId.HasValue, x => x.TeachingClassId == input.TeachingClassId.Value)
                .ToListAsync();
            if (schedules.Count == 0)
            {
                await unitOfWork.CommitAsync();
                return 0;
            }

            var existing = await db.Queryable<SchoolClassSession>()
                .Where(x => x.SchoolId == input.SchoolId && x.TermId == input.TermId && x.ScheduleId != null)
                .WhereIF(input.TeachingClassId.HasValue, x => x.TeachingClassId == input.TeachingClassId.Value)
                .Select(x => new { x.ScheduleId, x.SessionDate, x.StartSection, x.EndSection })
                .ToListAsync();
            var existingKeys = existing
                .Where(x => x.ScheduleId.HasValue)
                .Select(x => $"{x.ScheduleId!.Value:N}|{x.SessionDate:yyyyMMdd}|{x.StartSection}|{x.EndSection}")
                .ToHashSet(StringComparer.Ordinal);

            var teacherIds = schedules.Select(x => x.TeacherId).Distinct().ToList();
            var classroomIds = schedules.Select(x => x.ClassroomId).Distinct().ToList();
            var teachingClassIds = schedules.Select(x => x.TeachingClassId).Distinct().ToList();
            var occupied = await db.Queryable<SchoolClassSession>()
                .Where(x => x.SchoolId == input.SchoolId && x.TermId == input.TermId && x.Status != "CANCELLED")
                .Where(x => teacherIds.Contains(x.TeacherId) || classroomIds.Contains(x.ClassroomId) || teachingClassIds.Contains(x.TeachingClassId))
                .ToListAsync();
            var occupiedByDate = occupied
                .GroupBy(x => x.SessionDate)
                .ToDictionary(x => x.Key, x => x.ToList());

            var dayOffset = ((int)term.StartDate.DayOfWeek + 6) % 7;
            var firstMonday = term.StartDate.AddDays(-dayOffset);
            var now = DateTime.UtcNow;
            var rows = new List<SchoolClassSession>();
            foreach (var schedule in schedules
                         .OrderBy(x => x.TeachingClassId)
                         .ThenBy(x => x.DayOfWeek)
                         .ThenBy(x => x.StartSection)
                         .ThenBy(x => x.Id))
            {
                for (var week = schedule.StartWeek; week <= schedule.EndWeek; week++)
                {
                    var date = firstMonday.AddDays((week - 1) * 7 + schedule.DayOfWeek - 1);
                    if (date < term.StartDate || date > term.EndDate) continue;
                    var key = $"{schedule.Id:N}|{date:yyyyMMdd}|{schedule.StartSection}|{schedule.EndSection}";
                    if (!existingKeys.Add(key)) continue;

                    if (!occupiedByDate.TryGetValue(date, out var daySessions))
                    {
                        daySessions = [];
                        occupiedByDate[date] = daySessions;
                    }
                    if (GetSessionConflictMessage(
                            daySessions,
                            schedule.TeacherId,
                            schedule.ClassroomId,
                            schedule.TeachingClassId,
                            schedule.StartSection,
                            schedule.EndSection) != null)
                        continue;

                    var row = new SchoolClassSession
                    {
                        Id = IdGenerator.New(), SchoolId = input.SchoolId, TermId = input.TermId,
                        TeachingClassId = schedule.TeachingClassId, ScheduleId = schedule.Id, SessionDate = date,
                        TeacherId = schedule.TeacherId, ClassroomId = schedule.ClassroomId,
                        StartSection = schedule.StartSection, EndSection = schedule.EndSection,
                        Status = "SCHEDULED", SourceType = "SCHEDULE", CreatedAt = now
                    };
                    rows.Add(row);
                    daySessions.Add(row);
                }
            }
            if (rows.Count > 0) await db.Insertable(rows).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return rows.Count;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<SchoolAttendanceDto>> GetAttendanceAsync(SchoolAttendanceQuery input)
    {
        var page = await PageAsync(
            db.Queryable<SchoolAttendanceRecord>()
                .WhereIF(input.SessionId.HasValue, x => x.SessionId == input.SessionId.Value)
                .WhereIF(input.StudentId.HasValue, x => x.StudentId == input.StudentId.Value)
                .WhereIF(!string.IsNullOrWhiteSpace(input.Status), x => x.Status == input.Status!.Trim().ToUpper())
                .OrderBy(x => x.RecordedAt, OrderByType.Desc)
                .Select(x => new SchoolAttendanceDto
                {
                    Id = x.Id, SchoolId = x.SchoolId, SessionId = x.SessionId, StudentId = x.StudentId,
                    Status = x.Status, Remark = x.Remark, RecordedByTeacherId = x.RecordedByTeacherId, RecordedAt = x.RecordedAt
                }), input);

        if (page.Items.Count == 0) return page;
        var sessionIds = page.Items.Select(x => x.SessionId).Distinct().ToList();
        var studentIds = page.Items.Select(x => x.StudentId).Distinct().ToList();
        var teacherIds = page.Items.Where(x => x.RecordedByTeacherId.HasValue)
            .Select(x => x.RecordedByTeacherId!.Value).Distinct().ToList();
        var sessions = await db.Queryable<SchoolClassSession>().Where(x => sessionIds.Contains(x.Id)).ToListAsync();
        var classIds = sessions.Select(x => x.TeachingClassId).Distinct().ToList();
        var classes = classIds.Count == 0
            ? new List<SchoolTeachingClass>()
            : await db.Queryable<SchoolTeachingClass>().Where(x => classIds.Contains(x.Id)).ToListAsync();
        var students = await db.Queryable<SchoolStudent>().Where(x => studentIds.Contains(x.Id)).ToListAsync();
        var teachers = teacherIds.Count == 0
            ? new List<SchoolTeacher>()
            : await db.Queryable<SchoolTeacher>().Where(x => teacherIds.Contains(x.Id)).ToListAsync();
        var sessionMap = sessions.ToDictionary(x => x.Id);
        var classMap = classes.ToDictionary(x => x.Id);
        var studentMap = students.ToDictionary(x => x.Id);
        var teacherMap = teachers.ToDictionary(x => x.Id);
        foreach (var item in page.Items)
        {
            if (sessionMap.TryGetValue(item.SessionId, out var session))
            {
                item.TermId = session.TermId;
                item.TeachingClassId = session.TeachingClassId;
                item.SessionDate = session.SessionDate;
                item.StartSection = session.StartSection;
                item.EndSection = session.EndSection;
                if (classMap.TryGetValue(session.TeachingClassId, out var teachingClass))
                {
                    item.TeachingClassCode = teachingClass.Code;
                    item.TeachingClassName = teachingClass.Name;
                }
            }
            if (studentMap.TryGetValue(item.StudentId, out var student))
            {
                item.StudentNo = student.StudentNo;
                item.StudentName = student.Name;
            }
            if (item.RecordedByTeacherId.HasValue && teacherMap.TryGetValue(item.RecordedByTeacherId.Value, out var teacher))
                item.RecordedByTeacherName = teacher.Name;
        }
        return page;
    }

    public async Task SaveAttendanceAsync(SaveSchoolAttendanceInput input)
    {
        var session = await db.Queryable<SchoolClassSession>().Where(x => x.Id == input.SessionId).FirstAsync();
        if (session == null) throw new UserFriendlyException("实际课次不存在。");
        if (input.RecordedByTeacherId.HasValue && !await db.Queryable<SchoolTeacher>()
                .AnyAsync(x => x.Id == input.RecordedByTeacherId.Value && x.SchoolId == session.SchoolId))
            throw new UserFriendlyException("登记教师不存在或不属于当前课次学校。");
        if (!await db.Queryable<SchoolTeachingClassStudent>().AnyAsync(x => x.TeachingClassId == session.TeachingClassId && x.StudentId == input.StudentId && x.Status == "ACTIVE"))
            throw new UserFriendlyException("学生不在当前教学班。");

        var status = Normalize(input.Status);
        var allowed = new[] { "NORMAL", "LATE", "EARLY", "ABSENT", "LEAVE" };
        if (!allowed.Contains(status)) throw new UserFriendlyException("考勤状态无效。");
        var now = DateTime.UtcNow;
        var existing = await db.Queryable<SchoolAttendanceRecord>()
            .Where(x => x.SessionId == input.SessionId && x.StudentId == input.StudentId)
            .FirstAsync();
        if (existing == null)
        {
            await db.Insertable(new SchoolAttendanceRecord
            {
                Id = IdGenerator.New(), SchoolId = session.SchoolId, SessionId = input.SessionId, StudentId = input.StudentId,
                Status = status, Remark = Optional(input.Remark), RecordedByTeacherId = input.RecordedByTeacherId, RecordedAt = now
            }).ExecuteCommandAsync();
        }
        else
        {
            var remark = Optional(input.Remark);
            var recordingTeacherId = input.RecordedByTeacherId;
            await db.Updateable<SchoolAttendanceRecord>()
                .SetColumns(x => x.Status == status)
                .SetColumns(x => x.Remark == remark)
                .SetColumns(x => x.RecordedByTeacherId == recordingTeacherId)
                .SetColumns(x => x.RecordedAt == now)
                .SetColumns(x => x.UpdatedAt == now)
                .Where(x => x.Id == existing.Id).ExecuteCommandAsync();
        }
    }

    public async Task CorrectAttendanceAsync(CorrectSchoolAttendanceInput input)
    {
        var record = await LoadAttendanceRecordAsync(input.SessionId, input.StudentId);
        await EnsureAttendanceOperatorAsync(input.ChangedByTeacherId, record.SchoolId);

        var status = Normalize(input.Status);
        var allowed = new[] { "NORMAL", "LATE", "EARLY", "ABSENT", "LEAVE" };
        if (!allowed.Contains(status)) throw new UserFriendlyException("考勤状态无效。");
        var remark = Optional(input.Remark);
        var reason = Require(input.Reason, "考勤更正原因不能为空。");
        var now = DateTime.UtcNow;

        await unitOfWork.BeginAsync();
        try
        {
            await InsertAttendanceChangeAsync(record, "CORRECT", status, remark, reason, input.ChangedByTeacherId, now);
            await db.Updateable<SchoolAttendanceRecord>()
                .SetColumns(x => x.Status == status)
                .SetColumns(x => x.Remark == remark)
                .SetColumns(x => x.RecordedByTeacherId == input.ChangedByTeacherId)
                .SetColumns(x => x.RecordedAt == now)
                .SetColumns(x => x.UpdatedAt == now)
                .Where(x => x.Id == record.Id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task RevokeAttendanceAsync(RevokeSchoolAttendanceInput input)
    {
        var record = await LoadAttendanceRecordAsync(input.SessionId, input.StudentId);
        await EnsureAttendanceOperatorAsync(input.ChangedByTeacherId, record.SchoolId);
        var reason = Require(input.Reason, "考勤撤销原因不能为空。");
        var now = DateTime.UtcNow;

        await unitOfWork.BeginAsync();
        try
        {
            await InsertAttendanceChangeAsync(record, "REVOKE", "REVOKED", null, reason, input.ChangedByTeacherId, now);
            await db.Deleteable<SchoolAttendanceRecord>().Where(x => x.Id == record.Id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<SchoolAttendanceChangeLogDto>> GetAttendanceChangesAsync(SchoolAttendanceChangeQuery input)
    {
        var page = await PageAsync(
            db.Queryable<SchoolAttendanceChangeLog>()
                .Where(x => x.SessionId == input.SessionId)
                .WhereIF(input.StudentId.HasValue, x => x.StudentId == input.StudentId.Value)
                .OrderBy(x => x.ChangedAt, OrderByType.Desc)
                .Select(x => new SchoolAttendanceChangeLogDto
                {
                    Id = x.Id, SessionId = x.SessionId, StudentId = x.StudentId,
                    Action = x.Action, OldStatus = x.OldStatus, NewStatus = x.NewStatus,
                    OldRemark = x.OldRemark, NewRemark = x.NewRemark, Reason = x.Reason,
                    ChangedByTeacherId = x.ChangedByTeacherId, ChangedAt = x.ChangedAt
                }), input);
        if (page.Items.Count == 0) return page;

        var studentIds = page.Items.Select(x => x.StudentId).Distinct().ToArray();
        var students = await db.Queryable<SchoolStudent>().Where(x => studentIds.Contains(x.Id))
            .Select(x => new { x.Id, x.StudentNo, x.Name }).ToListAsync();
        var studentMap = students.ToDictionary(x => x.Id);
        var teacherIds = page.Items.Select(x => x.ChangedByTeacherId).Distinct().ToArray();
        var teachers = await db.Queryable<SchoolTeacher>().Where(x => teacherIds.Contains(x.Id))
            .Select(x => new { x.Id, x.Name }).ToListAsync();
        var teacherMap = teachers.ToDictionary(x => x.Id);
        foreach (var item in page.Items)
        {
            if (studentMap.TryGetValue(item.StudentId, out var student))
            {
                item.StudentNo = student.StudentNo;
                item.StudentName = student.Name;
            }
            if (teacherMap.TryGetValue(item.ChangedByTeacherId, out var teacher))
                item.ChangedByTeacherName = teacher.Name;
        }
        return page;
    }

    private async Task<SchoolAttendanceRecord> LoadAttendanceRecordAsync(Guid sessionId, Guid studentId) =>
        await db.Queryable<SchoolAttendanceRecord>().Where(x => x.SessionId == sessionId && x.StudentId == studentId).FirstAsync()
        ?? throw new UserFriendlyException("考勤记录不存在。");

    private async Task EnsureAttendanceOperatorAsync(Guid teacherId, Guid schoolId)
    {
        if (!await db.Queryable<SchoolTeacher>().AnyAsync(x => x.Id == teacherId && x.SchoolId == schoolId))
            throw new UserFriendlyException("操作教师不存在或不属于当前学校。");
    }

    private async Task InsertAttendanceChangeAsync(SchoolAttendanceRecord record, string action, string newStatus, string? newRemark, string reason, Guid changedByTeacherId, DateTime changedAt)
    {
        await db.Insertable(new SchoolAttendanceChangeLog
        {
            Id = IdGenerator.New(),
            SessionId = record.SessionId,
            StudentId = record.StudentId,
            Action = action,
            OldStatus = record.Status,
            NewStatus = newStatus,
            OldRemark = record.Remark,
            NewRemark = newRemark,
            Reason = reason,
            ChangedByTeacherId = changedByTeacherId,
            ChangedAt = changedAt
        }).ExecuteCommandAsync();
    }

    public async Task<PageResult<SchoolLeaveDto>> GetLeavesAsync(SchoolLeaveQuery input)
    {
        var result = await PageAsync(
        db.Queryable<SchoolLeaveRequest>()
            .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
            .WhereIF(input.StudentId.HasValue, x => x.StudentId == input.StudentId.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Status), x => x.Status == input.Status!.Trim().ToUpper())
            .OrderBy(x => x.AppliedAt, OrderByType.Desc)
            .Select(x => new SchoolLeaveDto
            {
                Id = x.Id, SchoolId = x.SchoolId, StudentId = x.StudentId, LeaveType = x.LeaveType,
                StartDate = x.StartDate, EndDate = x.EndDate, Reason = x.Reason, Status = x.Status,
                AppliedAt = x.AppliedAt, ReviewedAt = x.ReviewedAt
            }), input);
        if (result.Items.Count == 0) return result;
        var studentIds = result.Items.Select(x => x.StudentId).Distinct().ToArray();
        var students = await db.Queryable<SchoolStudent>().Where(x => studentIds.Contains(x.Id))
            .Select(x => new { x.Id, x.SchoolId, x.StudentNo, x.Name }).ToListAsync();
        var studentMap = students.ToDictionary(x => x.Id);
        foreach (var item in result.Items)
        {
            if (studentMap.TryGetValue(item.StudentId, out var student) && student.SchoolId == item.SchoolId)
            {
                item.StudentNo = student.StudentNo;
                item.StudentName = student.Name;
            }
        }
        return result;
    }

    public async Task<PageResult<SchoolLeaveApprovalDto>> GetLeaveApprovalsAsync(Guid leaveId, PageRequest input)
    {
        if (!await db.Queryable<SchoolLeaveRequest>().AnyAsync(x => x.Id == leaveId))
            throw new UserFriendlyException("请假申请不存在。");

        return await PageAsync(
            db.Queryable<SchoolLeaveApproval, SchoolTeacher>((approval, teacher) =>
                    new object[] { JoinType.Inner, approval.ReviewerTeacherId == teacher.Id })
                .Where((approval, teacher) => approval.LeaveRequestId == leaveId)
                .OrderBy((approval, teacher) => approval.ActedAt, OrderByType.Desc)
                .Select((approval, teacher) => new SchoolLeaveApprovalDto
                {
                    Id = approval.Id,
                    LeaveRequestId = approval.LeaveRequestId,
                    StepNo = approval.StepNo,
                    ReviewerTeacherId = approval.ReviewerTeacherId,
                    ReviewerTeacherName = teacher.Name,
                    Decision = approval.Decision,
                    Comment = approval.Comment,
                    ActedAt = approval.ActedAt
                }), input);
    }


    public async Task<Guid> CreateLeaveAsync(SaveSchoolLeaveInput input)
    {
        if (input.EndDate < input.StartDate) throw new UserFriendlyException("请假结束日期不能早于开始日期。");
        if (!await db.Queryable<SchoolStudent>().AnyAsync(x => x.Id == input.StudentId && x.SchoolId == input.SchoolId))
            throw new UserFriendlyException("学生不存在或不属于当前学校。");
        if (await db.Queryable<SchoolLeaveRequest>().AnyAsync(x => x.StudentId == input.StudentId && x.Status == "PENDING" && x.StartDate <= input.EndDate && x.EndDate >= input.StartDate))
            throw new UserFriendlyException("该时间段已有待审批请假申请。");
        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        await db.Insertable(new SchoolLeaveRequest
        {
            Id = id, SchoolId = input.SchoolId, StudentId = input.StudentId, LeaveType = Normalize(input.LeaveType),
            StartDate = input.StartDate, EndDate = input.EndDate, Reason = Require(input.Reason, "请假原因不能为空。"),
            Status = "PENDING", AppliedAt = now, CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task CancelLeaveAsync(Guid id)
    {
        var affected = await db.Updateable<SchoolLeaveRequest>()
            .SetColumns(x => new SchoolLeaveRequest { Status = "CANCELLED", UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == id && x.Status == "PENDING")
            .ExecuteCommandAsync();
        if (affected > 0) return;

        if (!await db.Queryable<SchoolLeaveRequest>().AnyAsync(x => x.Id == id))
            throw new UserFriendlyException("请假申请不存在。");
        throw new UserFriendlyException("只有待审批请假可以作废。");
    }

    public async Task ReviewLeaveAsync(Guid id, ReviewSchoolLeaveInput input)
    {
        var request = await db.Queryable<SchoolLeaveRequest>().Where(x => x.Id == id).FirstAsync();
        if (request == null) throw new UserFriendlyException("请假申请不存在。");

        if (request.Status != "PENDING") throw new UserFriendlyException("当前请假申请已处理。");
        if (!await db.Queryable<SchoolTeacher>().AnyAsync(x => x.Id == input.ReviewerTeacherId && x.SchoolId == request.SchoolId))
            throw new UserFriendlyException("审批教师不存在或不属于当前学校。");

        var now = DateTime.UtcNow;
        var decision = input.Approved ? "APPROVED" : "REJECTED";
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new SchoolLeaveApproval
            {
                Id = IdGenerator.New(), LeaveRequestId = id, StepNo = 1, ReviewerTeacherId = input.ReviewerTeacherId,
                Decision = decision, Comment = Optional(input.Comment), ActedAt = now
            }).ExecuteCommandAsync();
            await db.Updateable<SchoolLeaveRequest>()
                .SetColumns(x => new SchoolLeaveRequest { Status = decision, ReviewedAt = now, UpdatedAt = now })
                .Where(x => x.Id == id).ExecuteCommandAsync();

            if (input.Approved)
            {
                var enrolledClassIds = await db.Queryable<SchoolTeachingClassStudent>()
                    .Where(x => x.StudentId == request.StudentId && x.Status == "ACTIVE")
                    .Select(x => x.TeachingClassId).ToListAsync();
                var sessions = await db.Queryable<SchoolClassSession>()
                    .Where(x => x.SchoolId == request.SchoolId && x.SessionDate >= request.StartDate && x.SessionDate <= request.EndDate && x.Status != "CANCELLED")
                    .Where(x => enrolledClassIds.Contains(x.TeachingClassId))
                    .ToListAsync();
                var targetSessionIds = sessions.Select(x => x.Id).ToList();
                List<SchoolAttendanceRecord> existingAttendance = targetSessionIds.Count == 0
                    ? new List<SchoolAttendanceRecord>()
                    : await db.Queryable<SchoolAttendanceRecord>()
                        .Where(x => x.StudentId == request.StudentId && targetSessionIds.Contains(x.SessionId))
                        .ToListAsync();
                var existingMap = existingAttendance.ToDictionary(x => x.SessionId);
                var inserts = sessions
                    .Where(x => !existingMap.ContainsKey(x.Id))
                    .Select(x => new SchoolAttendanceRecord
                    {
                        Id = IdGenerator.New(), SchoolId = request.SchoolId, SessionId = x.Id, StudentId = request.StudentId,
                        Status = "LEAVE", Remark = "已批准请假自动同步", RecordedAt = now
                    }).ToList();
                if (inserts.Count > 0)
                {
                    await db.Insertable(inserts).ExecuteCommandAsync();
                }
                if (existingAttendance.Count > 0)
                {
                    existingAttendance.ForEach(x =>
                    {
                        x.Status = "LEAVE";
                        x.Remark = "已批准请假自动同步";
                        x.UpdatedAt = now;
                    });
                    await db.Updateable(existingAttendance).ExecuteCommandAsync();
                }
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<SchoolExamDto>> GetExamsAsync(SchoolExamQuery input)
    {
        var page = await PageAsync(
            db.Queryable<SchoolExam>()
                .WhereIF(input.Id.HasValue, x => x.Id == input.Id.Value)
                .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
                .WhereIF(input.TermId.HasValue, x => x.TermId == input.TermId.Value)
                .WhereIF(input.TeachingClassId.HasValue, x => x.TeachingClassId == input.TeachingClassId.Value)
                .WhereIF(!string.IsNullOrWhiteSpace(input.ExamType), x => x.ExamType == input.ExamType!.Trim().ToUpper())
                .WhereIF(!string.IsNullOrWhiteSpace(input.Status), x => x.Status == input.Status!.Trim().ToUpper())
                .OrderBy(x => x.StartTime, OrderByType.Desc)
                .Select(x => new SchoolExamDto
                {
                    Id = x.Id, SchoolId = x.SchoolId, TermId = x.TermId, TeachingClassId = x.TeachingClassId,
                    Name = x.Name, ExamType = x.ExamType, StartTime = x.StartTime, EndTime = x.EndTime,
                    ClassroomId = x.ClassroomId, InvigilatorTeacherId = x.InvigilatorTeacherId, MaxScore = x.MaxScore, Status = x.Status
                }), input);

        if (page.Items.Count == 0) return page;
        var classIds = page.Items.Select(x => x.TeachingClassId).Distinct().ToList();
        var classroomIds = page.Items.Where(x => x.ClassroomId.HasValue).Select(x => x.ClassroomId!.Value).Distinct().ToList();
        var teacherIds = page.Items.Where(x => x.InvigilatorTeacherId.HasValue).Select(x => x.InvigilatorTeacherId!.Value).Distinct().ToList();
        var classes = await db.Queryable<SchoolTeachingClass>().Where(x => classIds.Contains(x.Id)).ToListAsync();
        var classrooms = classroomIds.Count == 0
            ? new List<SchoolClassroom>()
            : await db.Queryable<SchoolClassroom>().Where(x => classroomIds.Contains(x.Id)).ToListAsync();
        var teachers = teacherIds.Count == 0
            ? new List<SchoolTeacher>()
            : await db.Queryable<SchoolTeacher>().Where(x => teacherIds.Contains(x.Id)).ToListAsync();
        var classMap = classes.ToDictionary(x => x.Id);
        var classroomMap = classrooms.ToDictionary(x => x.Id);
        var teacherMap = teachers.ToDictionary(x => x.Id);
        foreach (var item in page.Items)
        {
            if (classMap.TryGetValue(item.TeachingClassId, out var teachingClass))
            {
                item.TeachingClassCode = teachingClass.Code;
                item.TeachingClassName = teachingClass.Name;
            }
            if (item.ClassroomId.HasValue && classroomMap.TryGetValue(item.ClassroomId.Value, out var classroom))
            {
                item.ClassroomCode = classroom.RoomNo;
                item.ClassroomName = classroom.Name;
            }
            if (item.InvigilatorTeacherId.HasValue && teacherMap.TryGetValue(item.InvigilatorTeacherId.Value, out var teacher))
            {
                item.InvigilatorTeacherNo = teacher.EmployeeNo;
                item.InvigilatorTeacherName = teacher.Name;
            }
        }
        return page;
    }

    public async Task<List<SchoolExamScoreDto>> GetExamScoresAsync(Guid examId)
    {
        var exam = await db.Queryable<SchoolExam>().Where(x => x.Id == examId).FirstAsync();
        if (exam == null) throw new UserFriendlyException("考试不存在。");

        var students = await db.Queryable<SchoolTeachingClassStudent, SchoolStudent>((classStudent, student) =>
                new object[] { JoinType.Inner, classStudent.StudentId == student.Id })
            .Where((classStudent, student) => classStudent.TeachingClassId == exam.TeachingClassId && classStudent.Status == "ACTIVE")
            .OrderBy((classStudent, student) => student.StudentNo)
            .Select((classStudent, student) => new SchoolExamScoreDto
            {
                StudentId = student.Id,
                StudentNo = student.StudentNo,
                StudentName = student.Name
            }).ToListAsync();
        if (students.Count == 0) return students;

        var studentIds = students.Select(x => x.StudentId).ToList();
        var scores = await db.Queryable<SchoolExamScore>()
            .Where(x => x.ExamId == examId && studentIds.Contains(x.StudentId))
            .ToListAsync();
        var scoreMap = scores.ToDictionary(x => x.StudentId);
        foreach (var student in students)
        {
            if (!scoreMap.TryGetValue(student.StudentId, out var score)) continue;
            student.Score = score.Score;
            student.Remark = score.Remark;
        }
        return students;
    }


    public async Task<Guid> SaveExamAsync(SaveSchoolExamInput input)
    {
        if (input.EndTime <= input.StartTime) throw new UserFriendlyException("考试结束时间必须晚于开始时间。");
        var teachingClass = await db.Queryable<SchoolTeachingClass>().Where(x => x.Id == input.TeachingClassId).FirstAsync();
        if (teachingClass == null || teachingClass.SchoolId != input.SchoolId || teachingClass.TermId != input.TermId)
            throw new UserFriendlyException("教学班不存在或学校、学期不一致。");
        if (input.ClassroomId.HasValue && !await db.Queryable<SchoolClassroom>().AnyAsync(x => x.Id == input.ClassroomId.Value && x.SchoolId == input.SchoolId))
            throw new UserFriendlyException("考试教室不存在或不属于当前学校。");
        if (input.InvigilatorTeacherId.HasValue && !await db.Queryable<SchoolTeacher>().AnyAsync(x => x.Id == input.InvigilatorTeacherId.Value && x.SchoolId == input.SchoolId))
            throw new UserFriendlyException("监考教师不存在或不属于当前学校。");

        var id = input.Id ?? IdGenerator.New();
        var exists = input.Id.HasValue && await db.Queryable<SchoolExam>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("考试不存在。");
        var entity = new SchoolExam
        {
            Id = id, SchoolId = input.SchoolId, TermId = input.TermId, TeachingClassId = input.TeachingClassId,
            Name = Require(input.Name, "考试名称不能为空。"), ExamType = Normalize(input.ExamType), StartTime = input.StartTime,
            EndTime = input.EndTime, ClassroomId = input.ClassroomId, InvigilatorTeacherId = input.InvigilatorTeacherId,
            MaxScore = input.MaxScore, Status = Normalize(input.Status)
        };
        if (!exists)
        {
            entity.CreatedAt = DateTime.UtcNow;
            await db.Insertable(entity).ExecuteCommandAsync();
        }
        else
        {
            entity.UpdatedAt = DateTime.UtcNow;
            await db.Updateable(entity).Where(x => x.Id == id).ExecuteCommandAsync();
        }
        return id;
    }

    public async Task SaveExamScoreAsync(SaveSchoolExamScoreInput input)
    {
        var exam = await db.Queryable<SchoolExam>().Where(x => x.Id == input.ExamId).FirstAsync();
        if (exam == null) throw new UserFriendlyException("考试不存在。");
        if (input.Score > exam.MaxScore) throw new UserFriendlyException("成绩不能超过考试满分。");
        if (!await db.Queryable<SchoolTeachingClassStudent>().AnyAsync(x => x.TeachingClassId == exam.TeachingClassId && x.StudentId == input.StudentId && x.Status == "ACTIVE"))
            throw new UserFriendlyException("学生不在该考试对应教学班。");
        var now = DateTime.UtcNow;
        var existing = await db.Queryable<SchoolExamScore>().Where(x => x.ExamId == input.ExamId && x.StudentId == input.StudentId).FirstAsync();
        if (existing == null)
            await db.Insertable(new SchoolExamScore { Id = IdGenerator.New(), ExamId = input.ExamId, StudentId = input.StudentId, Score = input.Score, Remark = Optional(input.Remark), CreatedAt = now }).ExecuteCommandAsync();
        else
            await db.Updateable<SchoolExamScore>().SetColumns(x => new SchoolExamScore { Score = input.Score, Remark = Optional(input.Remark), UpdatedAt = now }).Where(x => x.Id == existing.Id).ExecuteCommandAsync();
    }

    public async Task<SchoolGradeSchemeDto> GetGradeSchemeAsync(Guid teachingClassId)
    {
        var teachingClass = await db.Queryable<SchoolTeachingClass>().Where(x => x.Id == teachingClassId).FirstAsync();
        if (teachingClass == null) throw new UserFriendlyException("教学班不存在。");

        var scheme = await db.Queryable<SchoolGradeScheme>()
            .Where(x => x.TeachingClassId == teachingClassId)
            .FirstAsync();
        if (scheme == null)
            return new SchoolGradeSchemeDto
            {
                SchoolId = teachingClass.SchoolId,
                TeachingClassId = teachingClassId,
                UsualWeight = 30,
                MidtermWeight = 20,
                FinalWeight = 50,
                IsDefault = true
            };

        return new SchoolGradeSchemeDto
        {
            SchoolId = scheme.SchoolId,
            TeachingClassId = scheme.TeachingClassId,
            UsualWeight = scheme.UsualWeight,
            MidtermWeight = scheme.MidtermWeight,
            FinalWeight = scheme.FinalWeight,
            UpdatedAt = scheme.UpdatedAt
        };
    }

    public async Task<PageResult<SchoolGradeChangeLogDto>> GetGradeChangesAsync(Guid gradeId, PageRequest input)
    {
        if (!await db.Queryable<SchoolCourseGrade>().AnyAsync(x => x.Id == gradeId))
            throw new UserFriendlyException("成绩不存在。");

        return await PageAsync(
            db.Queryable<SchoolGradeChangeLog, SchoolTeacher>((change, teacher) =>
                    new object[] { JoinType.Inner, change.ChangedByTeacherId == teacher.Id })
                .Where((change, teacher) => change.GradeId == gradeId)
                .OrderBy((change, teacher) => change.ChangedAt, OrderByType.Desc)
                .Select((change, teacher) => new SchoolGradeChangeLogDto
                {
                    Id = change.Id,
                    GradeId = change.GradeId,
                    OldUsualScore = change.OldUsualScore,
                    OldMidtermScore = change.OldMidtermScore,
                    OldFinalScore = change.OldFinalScore,
                    OldTotalScore = change.OldTotalScore,
                    NewUsualScore = change.NewUsualScore,
                    NewMidtermScore = change.NewMidtermScore,
                    NewFinalScore = change.NewFinalScore,
                    NewTotalScore = change.NewTotalScore,
                    Reason = change.Reason,
                    ChangedByTeacherId = change.ChangedByTeacherId,
                    ChangedByTeacherName = teacher.Name,
                    ChangedAt = change.ChangedAt
                }), input);
    }


    public async Task SaveGradeSchemeAsync(SaveSchoolGradeSchemeInput input)
    {
        if (input.UsualWeight + input.MidtermWeight + input.FinalWeight != 100)
            throw new UserFriendlyException("成绩构成权重合计必须为 100%。");
        if (!await db.Queryable<SchoolTeachingClass>().AnyAsync(x => x.Id == input.TeachingClassId && x.SchoolId == input.SchoolId))
            throw new UserFriendlyException("教学班不存在或不属于当前学校。");
        if (await db.Queryable<SchoolCourseGrade>().AnyAsync(x => x.TeachingClassId == input.TeachingClassId && x.Status != "DRAFT"))
            throw new UserFriendlyException("成绩已提交或发布，不能再修改成绩构成。");
        var existing = await db.Queryable<SchoolGradeScheme>().Where(x => x.TeachingClassId == input.TeachingClassId).FirstAsync();
        var now = DateTime.UtcNow;
        if (existing == null)
            await db.Insertable(new SchoolGradeScheme { Id = IdGenerator.New(), SchoolId = input.SchoolId, TeachingClassId = input.TeachingClassId, UsualWeight = input.UsualWeight, MidtermWeight = input.MidtermWeight, FinalWeight = input.FinalWeight, CreatedAt = now }).ExecuteCommandAsync();
        else
            await db.Updateable<SchoolGradeScheme>().SetColumns(x => new SchoolGradeScheme { UsualWeight = input.UsualWeight, MidtermWeight = input.MidtermWeight, FinalWeight = input.FinalWeight, UpdatedAt = now }).Where(x => x.Id == existing.Id).ExecuteCommandAsync();
    }

    public async Task<PageResult<SchoolCourseGradeDto>> GetGradesAsync(SchoolCourseGradeQuery input)
    {
        var result = await PageAsync(
        db.Queryable<SchoolCourseGrade>()
            .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
            .WhereIF(input.TermId.HasValue, x => x.TermId == input.TermId.Value)
            .WhereIF(input.TeachingClassId.HasValue, x => x.TeachingClassId == input.TeachingClassId.Value)
            .WhereIF(input.StudentId.HasValue, x => x.StudentId == input.StudentId.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Status), x => x.Status == input.Status!.Trim().ToUpper())
            .OrderBy(x => x.StudentId)
            .Select(x => new SchoolCourseGradeDto
            {
                Id = x.Id, SchoolId = x.SchoolId, TermId = x.TermId, TeachingClassId = x.TeachingClassId, StudentId = x.StudentId,
                UsualScore = x.UsualScore, MidtermScore = x.MidtermScore, FinalScore = x.FinalScore, TotalScore = x.TotalScore,
                GradePoint = x.GradePoint, Status = x.Status, SubmittedAt = x.SubmittedAt, PublishedAt = x.PublishedAt
            }), input);
        if (result.Items.Count == 0) return result;
        var studentIds = result.Items.Select(x => x.StudentId).Distinct().ToArray();
        var classIds = result.Items.Select(x => x.TeachingClassId).Distinct().ToArray();
        var students = await db.Queryable<SchoolStudent>().Where(x => studentIds.Contains(x.Id))
            .Select(x => new { x.Id, x.SchoolId, x.StudentNo, x.Name }).ToListAsync();
        var classes = await db.Queryable<SchoolTeachingClass>().Where(x => classIds.Contains(x.Id))
            .Select(x => new { x.Id, x.SchoolId, x.Name }).ToListAsync();
        var studentMap = students.ToDictionary(x => x.Id);
        var classMap = classes.ToDictionary(x => x.Id);
        foreach (var item in result.Items)
        {
            if (studentMap.TryGetValue(item.StudentId, out var student) && student.SchoolId == item.SchoolId)
            {
                item.StudentNo = student.StudentNo;
                item.StudentName = student.Name;
            }
            if (classMap.TryGetValue(item.TeachingClassId, out var teachingClass) && teachingClass.SchoolId == item.SchoolId)
                item.TeachingClassName = teachingClass.Name;
        }
        return result;
    }

    public async Task SaveGradeAsync(SaveSchoolCourseGradeInput input)
    {
        var teachingClass = await db.Queryable<SchoolTeachingClass>().Where(x => x.Id == input.TeachingClassId).FirstAsync();
        if (teachingClass == null) throw new UserFriendlyException("教学班不存在。");
        if (!await db.Queryable<SchoolTeachingClassStudent>().AnyAsync(x => x.TeachingClassId == input.TeachingClassId && x.StudentId == input.StudentId && x.Status == "ACTIVE"))
            throw new UserFriendlyException("学生不在当前教学班。");
        var scheme = await db.Queryable<SchoolGradeScheme>().Where(x => x.TeachingClassId == input.TeachingClassId).FirstAsync()
                     ?? new SchoolGradeScheme { UsualWeight = 30, MidtermWeight = 20, FinalWeight = 50 };
        var total = CalcTotal(input, scheme);
        var existing = await db.Queryable<SchoolCourseGrade>().Where(x => x.TeachingClassId == input.TeachingClassId && x.StudentId == input.StudentId).FirstAsync();
        if (existing != null && existing.Status != "DRAFT") throw new UserFriendlyException("成绩已提交或发布，不能直接修改。");
        var now = DateTime.UtcNow;
        if (existing == null)
        {
            await db.Insertable(new SchoolCourseGrade
            {
                Id = IdGenerator.New(), SchoolId = teachingClass.SchoolId, TermId = teachingClass.TermId,
                TeachingClassId = input.TeachingClassId, StudentId = input.StudentId, UsualScore = input.UsualScore,
                MidtermScore = input.MidtermScore, FinalScore = input.FinalScore, TotalScore = total,
                GradePoint = input.GradePoint, Status = "DRAFT", CreatedAt = now
            }).ExecuteCommandAsync();
        }
        else
        {
            await db.Updateable<SchoolCourseGrade>().SetColumns(x => new SchoolCourseGrade
            {
                UsualScore = input.UsualScore, MidtermScore = input.MidtermScore, FinalScore = input.FinalScore,
                TotalScore = total, GradePoint = input.GradePoint, UpdatedAt = now
            }).Where(x => x.Id == existing.Id).ExecuteCommandAsync();
        }
    }

    public async Task SubmitGradesAsync(Guid teachingClassId)
    {
        var studentCount = await db.Queryable<SchoolTeachingClassStudent>()
            .CountAsync(x => x.TeachingClassId == teachingClassId && x.Status == "ACTIVE");
        var gradeCount = await db.Queryable<SchoolCourseGrade>()
            .CountAsync(x => x.TeachingClassId == teachingClassId && x.Status == "DRAFT");
        if (studentCount == 0) throw new UserFriendlyException("教学班没有在读学生。");
        if (gradeCount != studentCount) throw new UserFriendlyException("仍有学生成绩未录入，不能提交。");
        await db.Updateable<SchoolCourseGrade>()
            .SetColumns(x => new SchoolCourseGrade { Status = "SUBMITTED", SubmittedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.TeachingClassId == teachingClassId && x.Status == "DRAFT").ExecuteCommandAsync();
    }

    public async Task PublishGradesAsync(Guid teachingClassId)
    {
        var submittedCount = await db.Queryable<SchoolCourseGrade>()
            .CountAsync(x => x.TeachingClassId == teachingClassId && x.Status == "SUBMITTED");
        if (submittedCount == 0) throw new UserFriendlyException("没有待发布的已提交成绩。");
        await db.Updateable<SchoolCourseGrade>()
            .SetColumns(x => new SchoolCourseGrade { Status = "PUBLISHED", PublishedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.TeachingClassId == teachingClassId && x.Status == "SUBMITTED").ExecuteCommandAsync();
    }

    public async Task CorrectGradeAsync(CorrectSchoolCourseGradeInput input)
    {
        var grade = await db.Queryable<SchoolCourseGrade>().Where(x => x.TeachingClassId == input.TeachingClassId && x.StudentId == input.StudentId).FirstAsync();
        if (grade == null || grade.Status != "PUBLISHED") throw new UserFriendlyException("只允许更正已发布成绩。");
        if (!await db.Queryable<SchoolTeacher>().AnyAsync(x => x.Id == input.ChangedByTeacherId && x.SchoolId == grade.SchoolId))
            throw new UserFriendlyException("更正操作教师不存在或不属于当前学校。");
        var scheme = await db.Queryable<SchoolGradeScheme>().Where(x => x.TeachingClassId == input.TeachingClassId).FirstAsync()
                     ?? new SchoolGradeScheme { UsualWeight = 30, MidtermWeight = 20, FinalWeight = 50 };
        var total = CalcTotal(input, scheme);
        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new SchoolGradeChangeLog
            {
                Id = IdGenerator.New(), GradeId = grade.Id,
                OldUsualScore = grade.UsualScore, OldMidtermScore = grade.MidtermScore, OldFinalScore = grade.FinalScore, OldTotalScore = grade.TotalScore,
                NewUsualScore = input.UsualScore, NewMidtermScore = input.MidtermScore, NewFinalScore = input.FinalScore, NewTotalScore = total,
                Reason = Require(input.Reason, "成绩更正原因不能为空。"), ChangedByTeacherId = input.ChangedByTeacherId, ChangedAt = now
            }).ExecuteCommandAsync();
            await db.Updateable<SchoolCourseGrade>().SetColumns(x => new SchoolCourseGrade
            {
                UsualScore = input.UsualScore, MidtermScore = input.MidtermScore, FinalScore = input.FinalScore,
                TotalScore = total, GradePoint = input.GradePoint, UpdatedAt = now
            }).Where(x => x.Id == grade.Id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task<PageResult<TDto>> PageAsync<TDto>(ISugarQueryable<TDto> query, PageRequest input)
    {
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<TDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    private async Task LockTermAsync(Guid schoolId, Guid termId)
    {
        var locked = await db.Ado.SqlQueryAsync<Guid>(
            "select id from school_term where id = @termId and school_id = @schoolId for update",
            new SugarParameter("@termId", termId),
            new SugarParameter("@schoolId", schoolId));
        if (locked.Count == 0) throw new UserFriendlyException("学期不存在或不属于当前学校。");
    }

    private static string? GetSessionConflictMessage(
        IEnumerable<SchoolClassSession> sessions,
        Guid teacherId,
        Guid classroomId,
        Guid teachingClassId,
        int startSection,
        int endSection)
    {
        var overlap = sessions
            .Where(x => x.Status != "CANCELLED" && x.StartSection <= endSection && x.EndSection >= startSection)
            .ToList();
        if (overlap.Any(x => x.TeacherId == teacherId)) return "教师在该课次时间已有安排。";
        if (overlap.Any(x => x.ClassroomId == classroomId)) return "教室在该课次时间已被占用。";
        if (overlap.Any(x => x.TeachingClassId == teachingClassId)) return "教学班在该课次时间已有安排。";
        return null;
    }

    private static decimal CalcTotal(SaveSchoolCourseGradeInput input, SchoolGradeScheme scheme) =>
        Math.Round(input.UsualScore * scheme.UsualWeight / 100m + input.MidtermScore * scheme.MidtermWeight / 100m + input.FinalScore * scheme.FinalWeight / 100m, 2);
    private static string Normalize(string value) => Require(value, "值不能为空。").ToUpperInvariant();
    private static string Require(string value, string message) => string.IsNullOrWhiteSpace(value) ? throw new UserFriendlyException(message) : value.Trim();
    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
