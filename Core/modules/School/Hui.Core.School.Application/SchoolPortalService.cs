using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.School.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.School;

public sealed partial class SchoolPortalService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<SchoolMeDto> GetMeAsync(Guid userId)
    {
        var bindings = await db.Queryable<SchoolAccountBinding>()
            .Where(x => x.UserId == userId && x.Enabled)
            .OrderBy(x => x.SubjectType)
            .ToListAsync();
        var result = new SchoolMeDto();
        if (bindings.Count == 0) return result;

        var schoolIds = bindings.Select(x => x.SchoolId).Distinct().ToList();
        var teacherIds = bindings.Where(x => x.SubjectType == "TEACHER").Select(x => x.SubjectId).Distinct().ToList();
        var studentIds = bindings.Where(x => x.SubjectType == "STUDENT").Select(x => x.SubjectId).Distinct().ToList();
        var schools = await db.Queryable<SchoolInfo>().Where(x => schoolIds.Contains(x.Id)).ToListAsync();
        List<SchoolTeacher> teachers = teacherIds.Count == 0
            ? []
            : await db.Queryable<SchoolTeacher>().Where(x => teacherIds.Contains(x.Id) && x.Enabled).ToListAsync();
        List<SchoolStudent> students = studentIds.Count == 0
            ? []
            : await db.Queryable<SchoolStudent>().Where(x => studentIds.Contains(x.Id) && x.Enabled).ToListAsync();
        var schoolMap = schools.ToDictionary(x => x.Id);
        var teacherMap = teachers.ToDictionary(x => x.Id);
        var studentMap = students.ToDictionary(x => x.Id);

        foreach (var binding in bindings)
        {
            if (!schoolMap.TryGetValue(binding.SchoolId, out var school)) continue;
            if (binding.SubjectType == "TEACHER" && teacherMap.TryGetValue(binding.SubjectId, out var teacher))
            {
                result.Identities.Add(new SchoolIdentityDto
                {
                    SchoolId = school.Id, SchoolName = school.Name, SubjectType = "TEACHER", SubjectId = teacher.Id,
                    Number = teacher.EmployeeNo, Name = teacher.Name
                });
            }
            else if (binding.SubjectType == "STUDENT" && studentMap.TryGetValue(binding.SubjectId, out var student))
            {
                result.Identities.Add(new SchoolIdentityDto
                {
                    SchoolId = school.Id, SchoolName = school.Name, SubjectType = "STUDENT", SubjectId = student.Id,
                    Number = student.StudentNo, Name = student.Name
                });
            }
        }
        return result;
    }

    public async Task<SchoolStudentDashboardDto> GetStudentDashboardAsync(Guid userId, Guid? schoolId)
    {
        var (_, student) = await ResolveStudentAsync(userId, schoolId);
        var term = await db.Queryable<SchoolTerm>().Where(x => x.SchoolId == student.SchoolId && x.IsCurrent && x.Enabled).FirstAsync();
        var teachingClassIds = await GetStudentTeachingClassIdsAsync(student.Id, term?.Id);
        var today = DateOnly.FromDateTime(DateTime.Today);
        var todayCount = teachingClassIds.Count == 0 ? 0 : await db.Queryable<SchoolClassSession>()
            .CountAsync(x => teachingClassIds.Contains(x.TeachingClassId) && x.SessionDate == today && x.Status != "CANCELLED");
        var pendingLeave = await db.Queryable<SchoolLeaveRequest>().CountAsync(x => x.StudentId == student.Id && x.Status == "PENDING");
        var absence = await db.Queryable<SchoolAttendanceRecord>().CountAsync(x => x.StudentId == student.Id && x.Status == "ABSENT");
        var dorm = await GetCurrentDormitoryAsync(student);
        return new SchoolStudentDashboardDto
        {
            SchoolId = student.SchoolId, StudentId = student.Id, StudentNo = student.StudentNo, Name = student.Name,
            CurrentTermName = term?.Name, TodayClassCount = todayCount, PendingLeaveCount = pendingLeave,
            AbsenceCount = absence,
            Dormitory = dorm == null ? null : $"{dorm.BuildingName} {dorm.RoomName} {dorm.BedNo}"
        };
    }

    public async Task<List<SchoolPortalScheduleDto>> GetStudentScheduleAsync(Guid userId, SchoolDateRangeQuery input)
    {
        ValidateDateRange(input.StartDate, input.EndDate);
        var (_, student) = await ResolveStudentAsync(userId, input.SchoolId);
        var classIds = await GetStudentTeachingClassIdsAsync(student.Id, null);
        return classIds.Count == 0 ? [] : await QuerySchedule(classIds, null, input.StartDate, input.EndDate);
    }

    public async Task<PageResult<SchoolStudentAttendanceDto>> GetStudentAttendanceAsync(Guid userId, SchoolStudentAttendanceQuery input)
    {
        var (_, student) = await ResolveStudentAsync(userId, input.SchoolId);
        var status = NormalizeOptional(input.Status);
        var query = db.Queryable<SchoolAttendanceRecord>()
            .InnerJoin<SchoolClassSession>((a, s) => a.SessionId == s.Id)
            .InnerJoin<SchoolTeachingClass>((a, s, c) => s.TeachingClassId == c.Id)
            .InnerJoin<SchoolCourseOffering>((a, s, c, o) => c.OfferingId == o.Id)
            .InnerJoin<SchoolCourse>((a, s, c, o, course) => o.CourseId == course.Id)
            .Where((a, s, c, o, course) => a.StudentId == student.Id)
            .WhereIF(input.TermId.HasValue, (a, s, c, o, course) => s.TermId == input.TermId.Value)
            .WhereIF(status != null, (a, s, c, o, course) => a.Status == status)
            .OrderBy((a, s, c, o, course) => s.SessionDate, OrderByType.Desc)
            .Select((a, s, c, o, course) => new SchoolStudentAttendanceDto
            {
                Id = a.Id, SessionId = s.Id, SessionDate = s.SessionDate, CourseName = course.Name,
                Status = a.Status, Remark = a.Remark
            });
        return await PageAsync(query, input);
    }

    public async Task<PageResult<SchoolStudentLeaveDto>> GetStudentLeavesAsync(Guid userId, SchoolStudentLeaveQuery input)
    {
        var (_, student) = await ResolveStudentAsync(userId, input.SchoolId);
        var status = NormalizeOptional(input.Status);
        var query = db.Queryable<SchoolLeaveRequest>()
            .Where(x => x.StudentId == student.Id)
            .WhereIF(status != null, x => x.Status == status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new SchoolStudentLeaveDto
            {
                Id = x.Id, StartDate = x.StartDate, EndDate = x.EndDate, LeaveType = x.LeaveType,
                Reason = x.Reason, Status = x.Status, CreatedAt = x.CreatedAt
            });
        return await PageAsync(query, input);
    }

    public async Task<Guid> CreateStudentLeaveAsync(Guid userId, SaveStudentLeaveInput input)
    {
        var (_, student) = await ResolveStudentAsync(userId, input.SchoolId);
        if (input.EndDate < input.StartDate) throw new UserFriendlyException("请假结束日期不能早于开始日期。");
        var overlap = await db.Queryable<SchoolLeaveRequest>().AnyAsync(x => x.StudentId == student.Id &&
            (x.Status == "PENDING" || x.Status == "APPROVED") && x.StartDate <= input.EndDate && x.EndDate >= input.StartDate);
        if (overlap) throw new UserFriendlyException("当前日期范围已有待审批或已批准请假。");
        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        await db.Insertable(new SchoolLeaveRequest
        {
            Id = id, SchoolId = student.SchoolId, StudentId = student.Id, StartDate = input.StartDate, EndDate = input.EndDate,
            LeaveType = Normalize(input.LeaveType), Reason = Require(input.Reason, "请假原因不能为空。"), Status = "PENDING",
            AppliedAt = now, CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task CancelStudentLeaveAsync(Guid userId, Guid id, Guid? schoolId)
    {
        var (_, student) = await ResolveStudentAsync(userId, schoolId);
        var row = await db.Queryable<SchoolLeaveRequest>().Where(x => x.Id == id && x.StudentId == student.Id).FirstAsync();
        if (row == null) throw new UserFriendlyException("请假申请不存在。");
        if (row.Status != "PENDING") throw new UserFriendlyException("只有待审批请假可以撤回。");
        await db.Updateable<SchoolLeaveRequest>().SetColumns(x => new SchoolLeaveRequest { Status = "CANCELLED", UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public async Task<PageResult<SchoolStudentExamDto>> GetStudentExamsAsync(Guid userId, SchoolPortalPageQuery input)
    {
        var (_, student) = await ResolveStudentAsync(userId, input.SchoolId);
        var classIds = await GetStudentTeachingClassIdsAsync(student.Id, input.TermId);
        if (classIds.Count == 0) return new PageResult<SchoolStudentExamDto>([], 0, input.PageIndex, input.PageSize);
        var query = db.Queryable<SchoolExam>()
            .InnerJoin<SchoolTeachingClass>((e, c) => e.TeachingClassId == c.Id)
            .InnerJoin<SchoolCourseOffering>((e, c, o) => c.OfferingId == o.Id)
            .InnerJoin<SchoolCourse>((e, c, o, course) => o.CourseId == course.Id)
            .LeftJoin<SchoolClassroom>((e, c, o, course, room) => e.ClassroomId == room.Id)
            .LeftJoin<SchoolExamScore>((e, c, o, course, room, score) => score.ExamId == e.Id && score.StudentId == student.Id)
            .Where((e, c, o, course, room, score) => classIds.Contains(e.TeachingClassId))
            .OrderBy((e, c, o, course, room, score) => e.StartTime, OrderByType.Desc)
            .Select((e, c, o, course, room, score) => new SchoolStudentExamDto
            {
                Id = e.Id, TeachingClassId = e.TeachingClassId, CourseName = course.Name, Name = e.Name,
                ExamType = e.ExamType, StartTime = e.StartTime, EndTime = e.EndTime,
                ClassroomName = room.Name, MaxScore = e.MaxScore, Score = score.Score
            });
        return await PageAsync(query, input);
    }

    public async Task<PageResult<SchoolStudentGradeDto>> GetStudentGradesAsync(Guid userId, SchoolPortalPageQuery input)
    {
        var (_, student) = await ResolveStudentAsync(userId, input.SchoolId);
        var query = db.Queryable<SchoolCourseGrade>()
            .InnerJoin<SchoolTeachingClass>((g, c) => g.TeachingClassId == c.Id)
            .InnerJoin<SchoolCourseOffering>((g, c, o) => c.OfferingId == o.Id)
            .InnerJoin<SchoolCourse>((g, c, o, course) => o.CourseId == course.Id)
            .Where((g, c, o, course) => g.StudentId == student.Id && g.Status == "PUBLISHED")
            .WhereIF(input.TermId.HasValue, (g, c, o, course) => g.TermId == input.TermId.Value)
            .OrderBy((g, c, o, course) => g.PublishedAt, OrderByType.Desc)
            .Select((g, c, o, course) => new SchoolStudentGradeDto
            {
                Id = g.Id, TeachingClassId = g.TeachingClassId, CourseName = course.Name,
                UsualScore = g.UsualScore, MidtermScore = g.MidtermScore, FinalScore = g.FinalScore,
                TotalScore = g.TotalScore, GradePoint = g.GradePoint, PublishedAt = g.PublishedAt
            });
        return await PageAsync(query, input);
    }

    public async Task<SchoolStudentAcademicOverviewDto> GetStudentAcademicOverviewAsync(Guid userId, Guid? schoolId)
    {
        var (_, student) = await ResolveStudentAsync(userId, schoolId);
        var department = await db.Queryable<SchoolDepartment>().Where(x => x.Id == student.DepartmentId).FirstAsync();
        var major = await db.Queryable<SchoolMajor>().Where(x => x.Id == student.MajorId).FirstAsync();
        var grade = await db.Queryable<SchoolGrade>().Where(x => x.Id == student.GradeId).FirstAsync();
        var schoolClass = await db.Queryable<SchoolClass>().Where(x => x.Id == student.ClassId).FirstAsync();
        var currentTerm = await db.Queryable<SchoolTerm>()
            .Where(x => x.SchoolId == student.SchoolId && x.IsCurrent && x.Enabled).FirstAsync();
        var gradeRows = await db.Queryable<SchoolCourseGrade>()
            .InnerJoin<SchoolTeachingClass>((g, c) => g.TeachingClassId == c.Id)
            .InnerJoin<SchoolCourseOffering>((g, c, o) => c.OfferingId == o.Id)
            .InnerJoin<SchoolCourse>((g, c, o, course) => o.CourseId == course.Id)
            .Where((g, c, o, course) => g.StudentId == student.Id && g.Status == "PUBLISHED")
            .Select((g, c, o, course) => new { g.TotalScore, g.GradePoint, course.Credits })
            .ToListAsync();
        var attendance = await db.Queryable<SchoolAttendanceRecord>()
            .Where(x => x.StudentId == student.Id)
            .GroupBy(x => x.Status)
            .Select(x => new { Status = x.Status, Count = SqlFunc.AggregateCount(x.Id) })
            .ToListAsync();
        var attendanceMap = attendance.ToDictionary(x => x.Status, x => x.Count);
        var gpaRows = gradeRows.Where(x => x.GradePoint.HasValue && x.Credits > 0).ToList();
        var gpaCredits = gpaRows.Sum(x => x.Credits);
        return new SchoolStudentAcademicOverviewDto
        {
            SchoolId = student.SchoolId,
            StudentId = student.Id,
            StudentNo = student.StudentNo,
            Name = student.Name,
            DepartmentName = department?.Name ?? string.Empty,
            MajorName = major?.Name ?? string.Empty,
            GradeName = grade?.Name ?? string.Empty,
            ClassName = schoolClass?.Name ?? string.Empty,
            CurrentTermName = currentTerm?.Name,
            PublishedCourseCount = gradeRows.Count,
            TotalCredits = gradeRows.Sum(x => x.Credits),
            AverageScore = gradeRows.Count == 0 ? null : Math.Round(gradeRows.Average(x => x.TotalScore), 2),
            WeightedGpa = gpaCredits <= 0 ? null : Math.Round(gpaRows.Sum(x => x.Credits * x.GradePoint!.Value) / gpaCredits, 2),
            AbsenceCount = attendanceMap.GetValueOrDefault("ABSENT"),
            LateCount = attendanceMap.GetValueOrDefault("LATE"),
            LeaveCount = attendanceMap.GetValueOrDefault("LEAVE"),
            PendingLeaveCount = await db.Queryable<SchoolLeaveRequest>().CountAsync(x => x.StudentId == student.Id && x.Status == "PENDING"),
            Dormitory = await GetCurrentDormitoryAsync(student)
        };
    }

    public async Task<List<SchoolStudentTermGradeSummaryDto>> GetStudentTermGradeSummariesAsync(Guid userId, Guid? schoolId)
    {
        var (_, student) = await ResolveStudentAsync(userId, schoolId);
        var rows = await db.Queryable<SchoolCourseGrade>()
            .InnerJoin<SchoolTeachingClass>((g, c) => g.TeachingClassId == c.Id)
            .InnerJoin<SchoolCourseOffering>((g, c, o) => c.OfferingId == o.Id)
            .InnerJoin<SchoolCourse>((g, c, o, course) => o.CourseId == course.Id)
            .InnerJoin<SchoolTerm>((g, c, o, course, term) => g.TermId == term.Id)
            .Where((g, c, o, course, term) => g.StudentId == student.Id && g.Status == "PUBLISHED")
            .Select((g, c, o, course, term) => new { g.TermId, TermName = term.Name, term.StartDate, g.TotalScore, g.GradePoint, course.Credits })
            .ToListAsync();
        return rows.GroupBy(x => new { x.TermId, x.TermName, x.StartDate })
            .OrderByDescending(x => x.Key.StartDate)
            .Select(group =>
            {
                var gpaRows = group.Where(x => x.GradePoint.HasValue && x.Credits > 0).ToList();
                var gpaCredits = gpaRows.Sum(x => x.Credits);
                return new SchoolStudentTermGradeSummaryDto
                {
                    TermId = group.Key.TermId,
                    TermName = group.Key.TermName,
                    CourseCount = group.Count(),
                    TotalCredits = group.Sum(x => x.Credits),
                    AverageScore = Math.Round(group.Average(x => x.TotalScore), 2),
                    GpaCredits = gpaCredits,
                    WeightedGpa = gpaCredits <= 0 ? null : Math.Round(gpaRows.Sum(x => x.Credits * x.GradePoint!.Value) / gpaCredits, 2)
                };
            }).ToList();
    }

    public async Task<SchoolStudentCourseDetailDto> GetStudentCourseDetailAsync(Guid userId, Guid teachingClassId, Guid? schoolId)
    {
        var (_, student) = await ResolveStudentAsync(userId, schoolId);
        if (!await db.Queryable<SchoolTeachingClassStudent>()
                .AnyAsync(x => x.TeachingClassId == teachingClassId && x.StudentId == student.Id))
            throw new UserFriendlyException("当前学生未选修该教学班。");

        var course = await db.Queryable<SchoolTeachingClass>()
            .InnerJoin<SchoolCourseOffering>((c, o) => c.OfferingId == o.Id)
            .InnerJoin<SchoolCourse>((c, o, course) => o.CourseId == course.Id)
            .InnerJoin<SchoolTeacher>((c, o, course, teacher) => c.TeacherId == teacher.Id)
            .InnerJoin<SchoolTerm>((c, o, course, teacher, term) => c.TermId == term.Id)
            .Where((c, o, course, teacher, term) => c.Id == teachingClassId && c.SchoolId == student.SchoolId)
            .Select((c, o, course, teacher, term) => new
            {
                c.Id, c.TermId, TermName = term.Name, TeachingClassCode = c.Code, TeachingClassName = c.Name,
                CourseCode = course.Code, CourseName = course.Name, course.Credits, course.CourseType,
                course.AssessmentMethod, TeacherId = teacher.Id, TeacherName = teacher.Name, teacher.Title
            }).FirstAsync();
        if (course == null) throw new UserFriendlyException("教学班不存在或已失效。");

        var sessions = await QuerySchedule([teachingClassId], null, DateOnly.MinValue, DateOnly.MaxValue);
        var sessionIds = sessions.Select(x => x.SessionId).ToList();
        List<SchoolAttendanceRecord> attendance = sessionIds.Count == 0
            ? []
            : await db.Queryable<SchoolAttendanceRecord>()
                .Where(x => x.StudentId == student.Id && sessionIds.Contains(x.SessionId)).ToListAsync();

        var examRows = await db.Queryable<SchoolExam>()
            .LeftJoin<SchoolClassroom>((e, room) => e.ClassroomId == room.Id)
            .LeftJoin<SchoolExamScore>((e, room, score) => score.ExamId == e.Id && score.StudentId == student.Id)
            .Where((e, room, score) => e.TeachingClassId == teachingClassId)
            .OrderBy((e, room, score) => e.StartTime)
            .Select((e, room, score) => new
            {
                e.Id, e.TeachingClassId, e.Name, e.ExamType, e.StartTime, e.EndTime,
                ClassroomName = room.Name, e.MaxScore, Score = (decimal?)score.Score
            }).ToListAsync();
        var exams = examRows.Select(x => new SchoolStudentExamDto
        {
            Id = x.Id, TeachingClassId = x.TeachingClassId, CourseName = course.CourseName,
            Name = x.Name, ExamType = x.ExamType, StartTime = x.StartTime, EndTime = x.EndTime,
            ClassroomName = x.ClassroomName, MaxScore = x.MaxScore, Score = x.Score
        }).ToList();

        var gradeRow = await db.Queryable<SchoolCourseGrade>()
            .Where(x => x.TeachingClassId == teachingClassId && x.StudentId == student.Id && x.Status == "PUBLISHED")
            .FirstAsync();
        SchoolStudentGradeDto? publishedGrade = gradeRow == null ? null : new SchoolStudentGradeDto
        {
            Id = gradeRow.Id, TeachingClassId = gradeRow.TeachingClassId, CourseName = course.CourseName,
            UsualScore = gradeRow.UsualScore, MidtermScore = gradeRow.MidtermScore, FinalScore = gradeRow.FinalScore,
            TotalScore = gradeRow.TotalScore, GradePoint = gradeRow.GradePoint, PublishedAt = gradeRow.PublishedAt
        };

        return new SchoolStudentCourseDetailDto
        {
            TeachingClassId = course.Id, TermId = course.TermId, TermName = course.TermName,
            TeachingClassCode = course.TeachingClassCode, TeachingClassName = course.TeachingClassName,
            CourseCode = course.CourseCode, CourseName = course.CourseName, Credits = course.Credits,
            CourseType = course.CourseType, AssessmentMethod = course.AssessmentMethod,
            TeacherId = course.TeacherId, TeacherName = course.TeacherName, TeacherTitle = course.Title,
            SessionCount = sessions.Count, CompletedSessionCount = sessions.Count(x => x.Status == "COMPLETED"),
            AttendanceCount = attendance.Count, AbsenceCount = attendance.Count(x => x.Status == "ABSENT"),
            LateCount = attendance.Count(x => x.Status == "LATE"), LeaveCount = attendance.Count(x => x.Status == "LEAVE"),
            PublishedGrade = publishedGrade, Sessions = sessions, Exams = exams
        };
    }

    public async Task<SchoolStudentTodayDto> GetStudentTodayAsync(Guid userId, Guid? schoolId)
    {
        var (_, student) = await ResolveStudentAsync(userId, schoolId);
        var today = DateOnly.FromDateTime(DateTime.Today);
        var classIds = await GetStudentTeachingClassIdsAsync(student.Id, null);
        List<SchoolPortalScheduleDto> courses = classIds.Count == 0 ? [] : await QuerySchedule(classIds, null, today, today);
        var todos = new List<SchoolPortalTodoDto>();

        var pendingLeaveCount = await db.Queryable<SchoolLeaveRequest>()
            .CountAsync(x => x.StudentId == student.Id && x.Status == "PENDING");
        if (pendingLeaveCount > 0)
        {
            todos.Add(new SchoolPortalTodoDto
            {
                Type = "LEAVE_PENDING",
                Title = $"{pendingLeaveCount} 条请假待审批",
                Description = "可在请假记录中查看审批进度。"
            });
        }

        if (classIds.Count > 0)
        {
            var now = DateTime.UtcNow;
            var examUntil = now.AddDays(7);
            var examRows = await db.Queryable<SchoolExam>()
                .InnerJoin<SchoolTeachingClass>((e, c) => e.TeachingClassId == c.Id)
                .InnerJoin<SchoolCourseOffering>((e, c, o) => c.OfferingId == o.Id)
                .InnerJoin<SchoolCourse>((e, c, o, course) => o.CourseId == course.Id)
                .Where((e, c, o, course) => classIds.Contains(e.TeachingClassId) && e.StartTime >= now && e.StartTime <= examUntil)
                .OrderBy((e, c, o, course) => e.StartTime)
                .Select((e, c, o, course) => new { e.Id, e.Name, e.StartTime, CourseName = course.Name })
                .ToListAsync();
            todos.AddRange(examRows.Select(x => new SchoolPortalTodoDto
            {
                Type = "EXAM_UPCOMING",
                Title = $"{x.CourseName}：{x.Name}",
                Description = "未来 7 天内有考试安排。",
                ReferenceId = x.Id,
                DueAt = x.StartTime
            }));
        }

        return new SchoolStudentTodayDto { Date = today, Courses = courses, Todos = todos };
    }

    public async Task<SchoolDormitoryInfoDto?> GetStudentDormitoryAsync(Guid userId, Guid? schoolId)
    {
        var (_, student) = await ResolveStudentAsync(userId, schoolId);
        return await GetCurrentDormitoryAsync(student);
    }

    public async Task<List<SchoolDormitoryInfoDto>> GetStudentDormitoryHistoryAsync(Guid userId, Guid? schoolId)
    {
        var (_, student) = await ResolveStudentAsync(userId, schoolId);
        return await db.Queryable<SchoolDormitoryAssignment>()
            .InnerJoin<SchoolDormitoryBed>((a, bed) => a.BedId == bed.Id)
            .InnerJoin<SchoolDormitoryRoom>((a, bed, room) => bed.RoomId == room.Id)
            .InnerJoin<SchoolDormitoryBuilding>((a, bed, room, building) => room.BuildingId == building.Id)
            .Where((a, bed, room, building) => a.StudentId == student.Id)
            .OrderBy((a, bed, room, building) => a.CheckInDate, OrderByType.Desc)
            .Select((a, bed, room, building) => new SchoolDormitoryInfoDto
            {
                AssignmentId = a.Id, BuildingName = building.Name, RoomName = room.Name, BedNo = bed.BedNo,
                CheckInDate = a.CheckInDate, CheckOutDate = a.CheckOutDate, Status = a.Status
            }).ToListAsync();
    }

    public async Task<SchoolTeacherDashboardDto> GetTeacherDashboardAsync(Guid userId, Guid? schoolId)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, schoolId);
        var term = await db.Queryable<SchoolTerm>().Where(x => x.SchoolId == teacher.SchoolId && x.IsCurrent && x.Enabled).FirstAsync();
        var classIds = await db.Queryable<SchoolTeachingClass>()
            .Where(x => x.TeacherId == teacher.Id && x.Status == "ACTIVE")
            .WhereIF(term != null, x => x.TermId == term!.Id)
            .Select(x => x.Id).ToListAsync();
        var today = DateOnly.FromDateTime(DateTime.Today);
        var todayCount = classIds.Count == 0 ? 0 : await db.Queryable<SchoolClassSession>()
            .CountAsync(x => classIds.Contains(x.TeachingClassId) && x.SessionDate == today && x.Status != "CANCELLED");
        var studentClassIds = await db.Queryable<SchoolClass>().Where(x => x.AdvisorTeacherId == teacher.Id).Select(x => x.Id).ToListAsync();
        List<Guid> studentIds = studentClassIds.Count == 0
            ? []
            : await db.Queryable<SchoolStudent>().Where(x => studentClassIds.Contains(x.ClassId)).Select(x => x.Id).ToListAsync();
        var pendingLeave = studentIds.Count == 0 ? 0 : await db.Queryable<SchoolLeaveRequest>().CountAsync(x => studentIds.Contains(x.StudentId) && x.Status == "PENDING");
        var examCount = classIds.Count == 0 ? 0 : await db.Queryable<SchoolExam>().CountAsync(x => classIds.Contains(x.TeachingClassId) && x.StartTime >= DateTime.UtcNow);
        return new SchoolTeacherDashboardDto
        {
            SchoolId = teacher.SchoolId, TeacherId = teacher.Id, EmployeeNo = teacher.EmployeeNo, Name = teacher.Name,
            CurrentTermName = term?.Name, ActiveTeachingClassCount = classIds.Count, TodayClassCount = todayCount,
            PendingLeaveCount = pendingLeave, UpcomingExamCount = examCount
        };
    }

    public async Task<SchoolAdvisorDashboardDto> GetAdvisorDashboardAsync(Guid userId, Guid? schoolId)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, schoolId);
        var term = await db.Queryable<SchoolTerm>()
            .Where(x => x.SchoolId == teacher.SchoolId && x.IsCurrent && x.Enabled).FirstAsync();
        var classes = await db.Queryable<SchoolClass>()
            .InnerJoin<SchoolMajor>((c, m) => c.MajorId == m.Id)
            .InnerJoin<SchoolGrade>((c, m, g) => c.GradeId == g.Id)
            .Where((c, m, g) => c.SchoolId == teacher.SchoolId && c.AdvisorTeacherId == teacher.Id && c.Enabled)
            .OrderBy((c, m, g) => c.Code)
            .Select((c, m, g) => new { c.Id, c.Code, c.Name, MajorName = m.Name, GradeName = g.Name })
            .ToListAsync();
        if (classes.Count == 0)
        {
            return new SchoolAdvisorDashboardDto
            {
                SchoolId = teacher.SchoolId,
                TeacherId = teacher.Id,
                TeacherName = teacher.Name,
                CurrentTermName = term?.Name
            };
        }

        var classIds = classes.Select(x => x.Id).ToList();
        var students = await db.Queryable<SchoolStudent>()
            .Where(x => classIds.Contains(x.ClassId) && x.Enabled)
            .Select(x => new { x.Id, x.ClassId }).ToListAsync();
        var studentIds = students.Select(x => x.Id).ToList();
        List<SchoolLeaveRequest> pendingLeaves = studentIds.Count == 0
            ? []
            : await db.Queryable<SchoolLeaveRequest>()
                .Where(x => studentIds.Contains(x.StudentId) && x.Status == "PENDING")
                .ToListAsync();

        var warningStudentIds = new HashSet<Guid>();
        if (term != null && studentIds.Count > 0)
        {
            var sessionIds = await db.Queryable<SchoolClassSession>()
                .Where(x => x.SchoolId == teacher.SchoolId && x.TermId == term.Id)
                .Select(x => x.Id).ToListAsync();
            if (sessionIds.Count > 0)
            {
                var absenceRows = await db.Queryable<SchoolAttendanceRecord>()
                    .Where(x => studentIds.Contains(x.StudentId) && sessionIds.Contains(x.SessionId) && x.Status == "ABSENT")
                    .Select(x => x.StudentId).ToListAsync();
                foreach (var group in absenceRows.GroupBy(x => x))
                    if (group.Count() >= 3) warningStudentIds.Add(group.Key);
            }

            var failedRows = await db.Queryable<SchoolCourseGrade>()
                .Where(x => x.SchoolId == teacher.SchoolId && x.TermId == term.Id && studentIds.Contains(x.StudentId) &&
                            x.Status == "PUBLISHED" && x.TotalScore < 60)
                .Select(x => x.StudentId).ToListAsync();
            foreach (var group in failedRows.GroupBy(x => x))
                if (group.Count() >= 2) warningStudentIds.Add(group.Key);
        }

        var studentCountMap = students.GroupBy(x => x.ClassId).ToDictionary(x => x.Key, x => x.Count());
        var studentClassMap = students.ToDictionary(x => x.Id, x => x.ClassId);
        var pendingLeaveCountMap = pendingLeaves
            .Where(x => studentClassMap.ContainsKey(x.StudentId))
            .GroupBy(x => studentClassMap[x.StudentId])
            .ToDictionary(x => x.Key, x => x.Count());
        var warningCountMap = warningStudentIds
            .Where(studentClassMap.ContainsKey)
            .GroupBy(x => studentClassMap[x])
            .ToDictionary(x => x.Key, x => x.Count());

        return new SchoolAdvisorDashboardDto
        {
            SchoolId = teacher.SchoolId,
            TeacherId = teacher.Id,
            TeacherName = teacher.Name,
            CurrentTermName = term?.Name,
            ClassCount = classes.Count,
            StudentCount = students.Count,
            PendingLeaveCount = pendingLeaves.Count,
            WarningStudentCount = warningStudentIds.Count,
            Classes = classes.Select(x => new SchoolAdvisorClassSummaryDto
            {
                ClassId = x.Id,
                ClassCode = x.Code,
                ClassName = x.Name,
                MajorName = x.MajorName,
                GradeName = x.GradeName,
                StudentCount = studentCountMap.GetValueOrDefault(x.Id),
                PendingLeaveCount = pendingLeaveCountMap.GetValueOrDefault(x.Id),
                WarningStudentCount = warningCountMap.GetValueOrDefault(x.Id)
            }).ToList()
        };
    }

    public async Task<PageResult<SchoolTeacherTeachingClassDto>> GetTeacherTeachingClassesAsync(Guid userId, SchoolTeacherTeachingClassQuery input)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, input.SchoolId);
        var status = NormalizeOptional(input.Status);
        var query = db.Queryable<SchoolTeachingClass>()
            .InnerJoin<SchoolCourseOffering>((c, o) => c.OfferingId == o.Id)
            .InnerJoin<SchoolCourse>((c, o, course) => o.CourseId == course.Id)
            .Where((c, o, course) => c.TeacherId == teacher.Id)
            .WhereIF(input.TermId.HasValue, (c, o, course) => c.TermId == input.TermId.Value)
            .WhereIF(status != null, (c, o, course) => c.Status == status)
            .OrderBy((c, o, course) => c.Code)
            .Select((c, o, course) => new SchoolTeacherTeachingClassDto
            {
                Id = c.Id, TermId = c.TermId, Code = c.Code, Name = c.Name, CourseName = course.Name,
                Status = c.Status, StudentCount = SqlFunc.Subqueryable<SchoolTeachingClassStudent>()
                    .Where(s => s.TeachingClassId == c.Id && s.Status == "ACTIVE").Count()
            });
        return await PageAsync(query, input);
    }

    public async Task<SchoolTeacherTeachingClassDetailDto> GetTeacherTeachingClassAsync(Guid userId, Guid id, Guid? schoolId)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, schoolId);
        var detail = await db.Queryable<SchoolTeachingClass>()
            .InnerJoin<SchoolCourseOffering>((c, o) => c.OfferingId == o.Id)
            .InnerJoin<SchoolCourse>((c, o, course) => o.CourseId == course.Id)
            .InnerJoin<SchoolTerm>((c, o, course, term) => c.TermId == term.Id)
            .Where((c, o, course, term) => c.Id == id && c.TeacherId == teacher.Id && c.SchoolId == teacher.SchoolId)
            .Select((c, o, course, term) => new SchoolTeacherTeachingClassDetailDto
            {
                Id = c.Id, TermId = c.TermId, TermName = term.Name, Code = c.Code, Name = c.Name,
                CourseCode = course.Code, CourseName = course.Name, Credits = course.Credits,
                Capacity = c.Capacity, StartWeek = o.StartWeek, EndWeek = o.EndWeek, Status = c.Status,
                StudentCount = SqlFunc.Subqueryable<SchoolTeachingClassStudent>()
                    .Where(x => x.TeachingClassId == c.Id && x.Status == "ACTIVE").Count()
            }).FirstAsync();
        return detail ?? throw new UserFriendlyException("教学班不存在或不属于当前教师。");
    }

    public async Task<List<SchoolTeacherTeachingClassStudentDto>> GetTeacherTeachingClassStudentsAsync(Guid userId, Guid id, Guid? schoolId)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, schoolId);
        if (!await db.Queryable<SchoolTeachingClass>().AnyAsync(x => x.Id == id && x.TeacherId == teacher.Id && x.SchoolId == teacher.SchoolId))
            throw new UserFriendlyException("教学班不存在或不属于当前教师。");
        return await db.Queryable<SchoolTeachingClassStudent>()
            .InnerJoin<SchoolStudent>((e, s) => e.StudentId == s.Id)
            .InnerJoin<SchoolClass>((e, s, c) => s.ClassId == c.Id)
            .InnerJoin<SchoolMajor>((e, s, c, m) => s.MajorId == m.Id)
            .InnerJoin<SchoolGrade>((e, s, c, m, g) => s.GradeId == g.Id)
            .Where((e, s, c, m, g) => e.TeachingClassId == id && e.Status == "ACTIVE")
            .OrderBy((e, s, c, m, g) => s.StudentNo)
            .Select((e, s, c, m, g) => new SchoolTeacherTeachingClassStudentDto
            {
                StudentId = s.Id, StudentNo = s.StudentNo, Name = s.Name,
                ClassName = c.Name, MajorName = m.Name, GradeName = g.Name, Status = s.Status
            }).ToListAsync();
    }

    public async Task<SchoolTeacherTeachingClassStatsDto> GetTeacherTeachingClassStatsAsync(Guid userId, Guid id, Guid? schoolId)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, schoolId);
        if (!await db.Queryable<SchoolTeachingClass>().AnyAsync(x => x.Id == id && x.TeacherId == teacher.Id && x.SchoolId == teacher.SchoolId))
            throw new UserFriendlyException("教学班不存在或不属于当前教师。");
        var studentCount = await db.Queryable<SchoolTeachingClassStudent>().CountAsync(x => x.TeachingClassId == id && x.Status == "ACTIVE");
        var sessionRows = await db.Queryable<SchoolClassSession>().Where(x => x.TeachingClassId == id).ToListAsync();
        var sessionIds = sessionRows.Select(x => x.Id).ToList();
        List<SchoolAttendanceRecord> attendance = sessionIds.Count == 0
            ? []
            : await db.Queryable<SchoolAttendanceRecord>().Where(x => sessionIds.Contains(x.SessionId)).ToListAsync();
        var gradeRows = await db.Queryable<SchoolCourseGrade>().Where(x => x.TeachingClassId == id).ToListAsync();
        var published = gradeRows.Where(x => x.Status == "PUBLISHED").ToList();
        return new SchoolTeacherTeachingClassStatsDto
        {
            TeachingClassId = id,
            StudentCount = studentCount,
            SessionCount = sessionRows.Count,
            CompletedSessionCount = sessionRows.Count(x => x.Status == "COMPLETED"),
            AttendanceRecordCount = attendance.Count,
            AbsenceCount = attendance.Count(x => x.Status == "ABSENT"),
            LateCount = attendance.Count(x => x.Status == "LATE"),
            LeaveCount = attendance.Count(x => x.Status == "LEAVE"),
            ExamCount = await db.Queryable<SchoolExam>().CountAsync(x => x.TeachingClassId == id),
            DraftGradeCount = gradeRows.Count(x => x.Status == "DRAFT"),
            SubmittedGradeCount = gradeRows.Count(x => x.Status == "SUBMITTED"),
            PublishedGradeCount = published.Count,
            AveragePublishedScore = published.Count == 0 ? null : Math.Round(published.Average(x => x.TotalScore), 2)
        };
    }

    public async Task<SchoolTeacherTodayDto> GetTeacherTodayAsync(Guid userId, Guid? schoolId)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, schoolId);
        var currentTerm = await db.Queryable<SchoolTerm>()
            .Where(x => x.SchoolId == teacher.SchoolId && x.IsCurrent && x.Enabled).FirstAsync();
        var classes = await db.Queryable<SchoolTeachingClass>()
            .Where(x => x.TeacherId == teacher.Id && x.SchoolId == teacher.SchoolId && x.Status == "ACTIVE")
            .WhereIF(currentTerm != null, x => x.TermId == currentTerm!.Id)
            .Select(x => new { x.Id, x.Name })
            .ToListAsync();
        var classIds = classes.Select(x => x.Id).ToList();
        var today = DateOnly.FromDateTime(DateTime.Today);
        List<SchoolPortalScheduleDto> schedule = classIds.Count == 0 ? [] : await QuerySchedule(classIds, null, today, today);
        var sessionIds = schedule.Select(x => x.SessionId).ToList();

        List<SchoolTeachingClassStudent> enrollmentRows = classIds.Count == 0
            ? []
            : await db.Queryable<SchoolTeachingClassStudent>()
                .Where(x => classIds.Contains(x.TeachingClassId) && x.Status == "ACTIVE")
                .ToListAsync();
        var studentCountMap = enrollmentRows.GroupBy(x => x.TeachingClassId).ToDictionary(x => x.Key, x => x.Count());
        var classStudentMap = enrollmentRows.GroupBy(x => x.TeachingClassId)
            .ToDictionary(x => x.Key, x => x.Select(y => y.StudentId).ToHashSet());
        List<SchoolAttendanceRecord> attendanceRows = sessionIds.Count == 0
            ? []
            : await db.Queryable<SchoolAttendanceRecord>()
                .Where(x => sessionIds.Contains(x.SessionId))
                .ToListAsync();
        var sessionClassMap = schedule.ToDictionary(x => x.SessionId, x => x.TeachingClassId);
        var attendanceCountMap = attendanceRows.GroupBy(x => x.SessionId).ToDictionary(x => x.Key, group =>
        {
            if (!sessionClassMap.TryGetValue(group.Key, out var classId) || !classStudentMap.TryGetValue(classId, out var activeStudentIds)) return 0;
            return group.Count(x => activeStudentIds.Contains(x.StudentId));
        });

        var courses = schedule.Select(x =>
        {
            var studentCount = studentCountMap.GetValueOrDefault(x.TeachingClassId);
            var recordedCount = attendanceCountMap.GetValueOrDefault(x.SessionId);
            return new SchoolTeacherTodaySessionDto
            {
                SessionId = x.SessionId,
                TeachingClassId = x.TeachingClassId,
                TeachingClassName = x.TeachingClassName,
                CourseName = x.CourseName,
                ClassroomName = x.ClassroomName,
                StartSection = x.StartSection,
                EndSection = x.EndSection,
                Status = x.Status,
                StudentCount = studentCount,
                AttendanceRecordedCount = recordedCount,
                AttendanceComplete = x.Status == "CANCELLED" || recordedCount >= studentCount
            };
        }).ToList();

        var todos = courses
            .Where(x => x.Status != "CANCELLED" && !x.AttendanceComplete)
            .Select(x => new SchoolPortalTodoDto
            {
                Type = "ATTENDANCE",
                Title = $"{x.CourseName} 点名未完成",
                Description = $"已记录 {x.AttendanceRecordedCount}/{x.StudentCount} 人。",
                ReferenceId = x.SessionId
            }).ToList();

        var advisorClassIds = await db.Queryable<SchoolClass>()
            .Where(x => x.SchoolId == teacher.SchoolId && x.AdvisorTeacherId == teacher.Id)
            .Select(x => x.Id).ToListAsync();
        if (advisorClassIds.Count > 0)
        {
            var advisorStudentIds = await db.Queryable<SchoolStudent>()
                .Where(x => advisorClassIds.Contains(x.ClassId) && x.Enabled)
                .Select(x => x.Id).ToListAsync();
            if (advisorStudentIds.Count > 0)
            {
                var pendingLeaveCount = await db.Queryable<SchoolLeaveRequest>()
                    .CountAsync(x => advisorStudentIds.Contains(x.StudentId) && x.Status == "PENDING");
                if (pendingLeaveCount > 0)
                {
                    todos.Add(new SchoolPortalTodoDto
                    {
                        Type = "LEAVE_REVIEW",
                        Title = $"{pendingLeaveCount} 条学生请假待审批",
                        Description = "仅统计本人负责行政班的待审批申请。"
                    });
                }
            }
        }

        if (classIds.Count > 0)
        {
            var gradeRows = await db.Queryable<SchoolCourseGrade>()
                .Where(x => classIds.Contains(x.TeachingClassId))
                .Select(x => new { x.TeachingClassId, x.StudentId, x.Status })
                .ToListAsync();
            foreach (var teachingClass in classes)
            {
                if (!classStudentMap.TryGetValue(teachingClass.Id, out var activeStudentIds) || activeStudentIds.Count == 0) continue;
                var classGrades = gradeRows.Where(x => x.TeachingClassId == teachingClass.Id && activeStudentIds.Contains(x.StudentId)).ToList();
                if (classGrades.Count < activeStudentIds.Count)
                {
                    todos.Add(new SchoolPortalTodoDto
                    {
                        Type = "GRADE_ENTRY",
                        Title = $"{teachingClass.Name} 成绩待录入",
                        Description = $"仍有 {activeStudentIds.Count - classGrades.Count} 人未录入课程总评。",
                        ReferenceId = teachingClass.Id
                    });
                }
                else if (classGrades.All(x => x.Status == "DRAFT"))
                {
                    todos.Add(new SchoolPortalTodoDto
                    {
                        Type = "GRADE_SUBMIT",
                        Title = $"{teachingClass.Name} 成绩待提交",
                        Description = "全部学生成绩已录入，可提交成绩。",
                        ReferenceId = teachingClass.Id
                    });
                }
            }
        }

        return new SchoolTeacherTodayDto { Date = today, Courses = courses, Todos = todos };
    }

    public async Task<SchoolTeacherGradeDistributionDto> GetTeacherGradeDistributionAsync(Guid userId, Guid teachingClassId, Guid? schoolId)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, schoolId);
        if (!await db.Queryable<SchoolTeachingClass>()
                .AnyAsync(x => x.Id == teachingClassId && x.TeacherId == teacher.Id && x.SchoolId == teacher.SchoolId))
            throw new UserFriendlyException("教学班不存在或不属于当前教师。");

        var studentIds = await db.Queryable<SchoolTeachingClassStudent>()
            .Where(x => x.TeachingClassId == teachingClassId && x.Status == "ACTIVE")
            .Select(x => x.StudentId).ToListAsync();
        List<SchoolCourseGrade> grades = studentIds.Count == 0
            ? []
            : await db.Queryable<SchoolCourseGrade>()
                .Where(x => x.TeachingClassId == teachingClassId && studentIds.Contains(x.StudentId))
                .ToListAsync();

        return new SchoolTeacherGradeDistributionDto
        {
            TeachingClassId = teachingClassId,
            StudentCount = studentIds.Count,
            RecordedCount = grades.Count,
            UnrecordedCount = Math.Max(0, studentIds.Count - grades.Count),
            DraftCount = grades.Count(x => x.Status == "DRAFT"),
            SubmittedCount = grades.Count(x => x.Status == "SUBMITTED"),
            PublishedCount = grades.Count(x => x.Status == "PUBLISHED"),
            AverageScore = grades.Count == 0 ? null : Math.Round(grades.Average(x => x.TotalScore), 2),
            HighestScore = grades.Count == 0 ? null : grades.Max(x => x.TotalScore),
            LowestScore = grades.Count == 0 ? null : grades.Min(x => x.TotalScore),
            ExcellentCount = grades.Count(x => x.TotalScore >= 90),
            GoodCount = grades.Count(x => x.TotalScore >= 80 && x.TotalScore < 90),
            MediumCount = grades.Count(x => x.TotalScore >= 70 && x.TotalScore < 80),
            PassCount = grades.Count(x => x.TotalScore >= 60 && x.TotalScore < 70),
            FailCount = grades.Count(x => x.TotalScore < 60)
        };
    }

    public async Task<List<SchoolTeacherAttendanceTrendItemDto>> GetTeacherAttendanceTrendAsync(Guid userId, Guid teachingClassId, int take, Guid? schoolId)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, schoolId);
        if (!await db.Queryable<SchoolTeachingClass>()
                .AnyAsync(x => x.Id == teachingClassId && x.TeacherId == teacher.Id && x.SchoolId == teacher.SchoolId))
            throw new UserFriendlyException("教学班不存在或不属于当前教师。");

        take = Math.Clamp(take, 1, 100);
        var studentIds = await db.Queryable<SchoolTeachingClassStudent>()
            .Where(x => x.TeachingClassId == teachingClassId && x.Status == "ACTIVE")
            .Select(x => x.StudentId).ToListAsync();
        var studentCount = studentIds.Count;
        var sessions = await db.Queryable<SchoolClassSession>()
            .Where(x => x.TeachingClassId == teachingClassId && x.Status != "CANCELLED")
            .OrderBy(x => x.SessionDate, OrderByType.Desc)
            .OrderBy(x => x.StartSection, OrderByType.Desc)
            .Take(take)
            .ToListAsync();
        if (sessions.Count == 0) return [];

        var sessionIds = sessions.Select(x => x.Id).ToList();
        List<SchoolAttendanceRecord> records = studentIds.Count == 0
            ? []
            : await db.Queryable<SchoolAttendanceRecord>()
                .Where(x => sessionIds.Contains(x.SessionId) && studentIds.Contains(x.StudentId)).ToListAsync();
        var recordMap = records.GroupBy(x => x.SessionId).ToDictionary(x => x.Key, x => x.ToList());

        return sessions
            .OrderBy(x => x.SessionDate)
            .ThenBy(x => x.StartSection)
            .Select(session =>
            {
                var sessionRecords = recordMap.GetValueOrDefault(session.Id) ?? [];
                return new SchoolTeacherAttendanceTrendItemDto
                {
                    SessionId = session.Id,
                    SessionDate = session.SessionDate,
                    StartSection = session.StartSection,
                    EndSection = session.EndSection,
                    Status = session.Status,
                    StudentCount = studentCount,
                    RecordedCount = sessionRecords.Count,
                    UnrecordedCount = Math.Max(0, studentCount - sessionRecords.Count),
                    NormalCount = sessionRecords.Count(x => x.Status == "NORMAL"),
                    LateCount = sessionRecords.Count(x => x.Status == "LATE"),
                    EarlyCount = sessionRecords.Count(x => x.Status == "EARLY"),
                    AbsentCount = sessionRecords.Count(x => x.Status == "ABSENT"),
                    LeaveCount = sessionRecords.Count(x => x.Status == "LEAVE")
                };
            }).ToList();
    }

    public async Task<SchoolTeacherStudentDetailDto> GetTeacherStudentDetailAsync(Guid userId, Guid teachingClassId, Guid studentId, Guid? schoolId)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, schoolId);
        var teachingClass = await db.Queryable<SchoolTeachingClass>()
            .Where(x => x.Id == teachingClassId && x.TeacherId == teacher.Id && x.SchoolId == teacher.SchoolId)
            .FirstAsync();
        if (teachingClass == null) throw new UserFriendlyException("教学班不存在或不属于当前教师。");

        var enrollment = await db.Queryable<SchoolTeachingClassStudent>()
            .Where(x => x.TeachingClassId == teachingClassId && x.StudentId == studentId)
            .FirstAsync();
        if (enrollment == null) throw new UserFriendlyException("学生不属于当前教学班。");

        var student = await db.Queryable<SchoolStudent>()
            .InnerJoin<SchoolClass>((s, c) => s.ClassId == c.Id)
            .InnerJoin<SchoolMajor>((s, c, m) => s.MajorId == m.Id)
            .InnerJoin<SchoolGrade>((s, c, m, g) => s.GradeId == g.Id)
            .Where((s, c, m, g) => s.Id == studentId && s.SchoolId == teacher.SchoolId)
            .Select((s, c, m, g) => new
            {
                s.Id, s.StudentNo, s.Name, StudentStatus = s.Status,
                ClassName = c.Name, MajorName = m.Name, GradeName = g.Name
            }).FirstAsync();
        if (student == null) throw new UserFriendlyException("学生不存在。");

        var sessions = await db.Queryable<SchoolClassSession>()
            .Where(x => x.TeachingClassId == teachingClassId)
            .OrderBy(x => x.SessionDate)
            .OrderBy(x => x.StartSection)
            .ToListAsync();
        var sessionIds = sessions.Select(x => x.Id).ToList();
        List<SchoolAttendanceRecord> attendanceRows = sessionIds.Count == 0
            ? []
            : await db.Queryable<SchoolAttendanceRecord>()
                .Where(x => x.StudentId == studentId && sessionIds.Contains(x.SessionId)).ToListAsync();
        var attendanceMap = attendanceRows.ToDictionary(x => x.SessionId);
        var attendance = sessions.Select(session =>
        {
            attendanceMap.TryGetValue(session.Id, out var row);
            return new SchoolTeacherStudentAttendanceBriefDto
            {
                SessionId = session.Id, SessionDate = session.SessionDate,
                StartSection = session.StartSection, EndSection = session.EndSection,
                Status = row?.Status ?? "UNRECORDED", Remark = row?.Remark
            };
        }).ToList();

        var exams = await db.Queryable<SchoolExam>()
            .LeftJoin<SchoolExamScore>((e, score) => score.ExamId == e.Id && score.StudentId == studentId)
            .Where((e, score) => e.TeachingClassId == teachingClassId)
            .OrderBy((e, score) => e.StartTime)
            .Select((e, score) => new SchoolTeacherStudentExamBriefDto
            {
                ExamId = e.Id, ExamName = e.Name, ExamType = e.ExamType,
                StartTime = e.StartTime, MaxScore = e.MaxScore, Score = score.Score
            }).ToListAsync();

        var gradeRow = await db.Queryable<SchoolCourseGrade>()
            .Where(x => x.TeachingClassId == teachingClassId && x.StudentId == studentId)
            .FirstAsync();
        SchoolTeacherCourseGradeDto? courseGrade = gradeRow == null ? null : new SchoolTeacherCourseGradeDto
        {
            Id = gradeRow.Id, TeachingClassId = gradeRow.TeachingClassId, StudentId = gradeRow.StudentId,
            StudentNo = student.StudentNo, StudentName = student.Name,
            UsualScore = gradeRow.UsualScore, MidtermScore = gradeRow.MidtermScore, FinalScore = gradeRow.FinalScore,
            TotalScore = gradeRow.TotalScore, GradePoint = gradeRow.GradePoint, Status = gradeRow.Status
        };

        var term = await db.Queryable<SchoolTerm>().Where(x => x.Id == teachingClass.TermId).FirstAsync();
        List<SchoolTeacherStudentLeaveBriefDto> leaves = term == null
            ? []
            : await db.Queryable<SchoolLeaveRequest>()
                .Where(x => x.StudentId == studentId && x.StartDate <= term.EndDate && x.EndDate >= term.StartDate)
                .OrderBy(x => x.StartDate, OrderByType.Desc)
                .Select(x => new SchoolTeacherStudentLeaveBriefDto
                {
                    Id = x.Id, StartDate = x.StartDate, EndDate = x.EndDate,
                    LeaveType = x.LeaveType, Status = x.Status
                }).ToListAsync();

        return new SchoolTeacherStudentDetailDto
        {
            TeachingClassId = teachingClassId, StudentId = student.Id, StudentNo = student.StudentNo, Name = student.Name,
            ClassName = student.ClassName, MajorName = student.MajorName, GradeName = student.GradeName,
            StudentStatus = student.StudentStatus, EnrollmentStatus = enrollment.Status,
            SessionCount = sessions.Count, AttendanceCount = attendanceRows.Count,
            AbsenceCount = attendanceRows.Count(x => x.Status == "ABSENT"),
            LateCount = attendanceRows.Count(x => x.Status == "LATE"),
            LeaveCount = attendanceRows.Count(x => x.Status == "LEAVE"),
            CourseGrade = courseGrade, Attendance = attendance, Exams = exams, Leaves = leaves
        };
    }

    public async Task<List<SchoolPortalScheduleDto>> GetTeacherScheduleAsync(Guid userId, SchoolDateRangeQuery input)
    {
        ValidateDateRange(input.StartDate, input.EndDate);
        var (_, teacher) = await ResolveTeacherAsync(userId, input.SchoolId);
        return await QuerySchedule(null, teacher.Id, input.StartDate, input.EndDate);
    }

    public async Task<List<SchoolSessionStudentAttendanceDto>> GetTeacherSessionAttendanceAsync(Guid userId, Guid sessionId, Guid? schoolId)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, schoolId);
        var session = await EnsureTeacherSessionAsync(teacher, sessionId);
        var students = await db.Queryable<SchoolTeachingClassStudent>()
            .InnerJoin<SchoolStudent>((e, s) => e.StudentId == s.Id)
            .Where((e, s) => e.TeachingClassId == session.TeachingClassId && e.Status == "ACTIVE")
            .OrderBy((e, s) => s.StudentNo)
            .Select((e, s) => new { s.Id, s.StudentNo, s.Name }).ToListAsync();
        if (students.Count == 0) return [];
        var ids = students.Select(x => x.Id).ToList();
        var records = await db.Queryable<SchoolAttendanceRecord>().Where(x => x.SessionId == sessionId && ids.Contains(x.StudentId)).ToListAsync();
        var map = records.ToDictionary(x => x.StudentId);
        return students.Select(x =>
        {
            map.TryGetValue(x.Id, out var record);
            return new SchoolSessionStudentAttendanceDto
            {
                StudentId = x.Id,
                StudentNo = x.StudentNo,
                StudentName = x.Name,
                Status = record?.Status ?? "NORMAL",
                Remark = record?.Remark
            };
        }).ToList();
    }

    public async Task SaveTeacherAttendanceAsync(Guid userId, SaveTeacherAttendanceBatchInput input)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, input.SchoolId);
        var session = await EnsureTeacherSessionAsync(teacher, input.SessionId);
        var studentIds = input.Items.Select(x => x.StudentId).Distinct().ToList();
        if (studentIds.Count != input.Items.Count) throw new UserFriendlyException("点名列表包含重复学生。");
        var validIds = await db.Queryable<SchoolTeachingClassStudent>()
            .Where(x => x.TeachingClassId == session.TeachingClassId && x.Status == "ACTIVE" && studentIds.Contains(x.StudentId))
            .Select(x => x.StudentId).ToListAsync();
        if (validIds.Count != studentIds.Count) throw new UserFriendlyException("点名列表包含不属于当前教学班的学生。");

        var existing = await db.Queryable<SchoolAttendanceRecord>().Where(x => x.SessionId == session.Id && studentIds.Contains(x.StudentId)).ToListAsync();
        var map = existing.ToDictionary(x => x.StudentId);
        var now = DateTime.UtcNow;
        var inserts = new List<SchoolAttendanceRecord>();
        foreach (var item in input.Items)
        {
            var status = NormalizeAttendanceStatus(item.Status);
            if (map.TryGetValue(item.StudentId, out var row))
            {
                if (row.Status == "LEAVE" && status != "LEAVE")
                    throw new UserFriendlyException("已批准请假的学生考勤不能直接覆盖，请先处理请假状态。");
                row.Status = status;
                row.Remark = Optional(item.Remark);
                row.RecordedByTeacherId = teacher.Id;
                row.RecordedAt = now;
                row.UpdatedAt = now;
            }
            else
            {
                inserts.Add(new SchoolAttendanceRecord
                {
                    Id = IdGenerator.New(), SchoolId = teacher.SchoolId, SessionId = session.Id, StudentId = item.StudentId,
                    Status = status, Remark = Optional(item.Remark), RecordedByTeacherId = teacher.Id, RecordedAt = now
                });
            }
        }
        if (existing.Count > 0) await db.Updateable(existing).ExecuteCommandAsync();
        if (inserts.Count > 0) await db.Insertable(inserts).ExecuteCommandAsync();
    }

    public async Task<PageResult<SchoolTeacherLeaveDto>> GetTeacherLeavesAsync(Guid userId, SchoolTeacherLeaveQuery input)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, input.SchoolId);
        var classIds = await db.Queryable<SchoolClass>().Where(x => x.AdvisorTeacherId == teacher.Id).Select(x => x.Id).ToListAsync();
        if (classIds.Count == 0) return new PageResult<SchoolTeacherLeaveDto>([], 0, input.PageIndex, input.PageSize);
        var studentIds = await db.Queryable<SchoolStudent>().Where(x => classIds.Contains(x.ClassId)).Select(x => x.Id).ToListAsync();
        var status = NormalizeOptional(input.Status);
        var query = db.Queryable<SchoolLeaveRequest>()
            .InnerJoin<SchoolStudent>((r, s) => r.StudentId == s.Id)
            .Where((r, s) => studentIds.Contains(r.StudentId))
            .WhereIF(status != null, (r, s) => r.Status == status)
            .OrderBy((r, s) => r.CreatedAt, OrderByType.Desc)
            .Select((r, s) => new SchoolTeacherLeaveDto
            {
                Id = r.Id, StudentId = s.Id, StudentNo = s.StudentNo, StudentName = s.Name,
                StartDate = r.StartDate, EndDate = r.EndDate, LeaveType = r.LeaveType,
                Reason = r.Reason, Status = r.Status, CreatedAt = r.CreatedAt
            });
        return await PageAsync(query, input);
    }

    public async Task ReviewTeacherLeaveAsync(Guid userId, Guid id, ReviewTeacherLeaveInput input)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, input.SchoolId);
        var request = await db.Queryable<SchoolLeaveRequest>().Where(x => x.Id == id && x.SchoolId == teacher.SchoolId).FirstAsync();
        if (request == null) throw new UserFriendlyException("请假申请不存在。");
        if (request.Status != "PENDING") throw new UserFriendlyException("当前请假申请已经处理。");
        var student = await db.Queryable<SchoolStudent>().Where(x => x.Id == request.StudentId).FirstAsync();
        if (student == null || !await db.Queryable<SchoolClass>().AnyAsync(x => x.Id == student.ClassId && x.AdvisorTeacherId == teacher.Id))
            throw new UserFriendlyException("只能审批本人负责行政班学生的请假。");

        var decision = input.Approved ? "APPROVED" : "REJECTED";
        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new SchoolLeaveApproval
            {
                Id = IdGenerator.New(), LeaveRequestId = id, StepNo = 1, ReviewerTeacherId = teacher.Id,
                Decision = decision, Comment = Optional(input.Comment), ActedAt = now
            }).ExecuteCommandAsync();
            await db.Updateable<SchoolLeaveRequest>()
                .SetColumns(x => new SchoolLeaveRequest { Status = decision, ReviewedAt = now, UpdatedAt = now })
                .Where(x => x.Id == id).ExecuteCommandAsync();
            if (input.Approved) await SyncApprovedLeaveAttendanceAsync(request, now);
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<SchoolTeacherExamDto>> GetTeacherExamsAsync(Guid userId, SchoolPortalPageQuery input)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, input.SchoolId);
        var classIds = await db.Queryable<SchoolTeachingClass>()
            .Where(x => x.TeacherId == teacher.Id)
            .WhereIF(input.TermId.HasValue, x => x.TermId == input.TermId.Value)
            .Select(x => x.Id).ToListAsync();
        if (classIds.Count == 0) return new PageResult<SchoolTeacherExamDto>([], 0, input.PageIndex, input.PageSize);
        var query = db.Queryable<SchoolExam>().Where(x => classIds.Contains(x.TeachingClassId))
            .OrderBy(x => x.StartTime, OrderByType.Desc)
            .Select(x => new SchoolTeacherExamDto
            {
                Id = x.Id, TeachingClassId = x.TeachingClassId, Name = x.Name, ExamType = x.ExamType,
                StartTime = x.StartTime, EndTime = x.EndTime, MaxScore = x.MaxScore
            });
        return await PageAsync(query, input);
    }

    public async Task<List<SchoolTeacherExamScoreDto>> GetTeacherExamScoresAsync(Guid userId, Guid examId, Guid? schoolId)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, schoolId);
        var exam = await EnsureTeacherExamAsync(teacher, examId);
        var students = await db.Queryable<SchoolTeachingClassStudent>()
            .InnerJoin<SchoolStudent>((e, s) => e.StudentId == s.Id)
            .Where((e, s) => e.TeachingClassId == exam.TeachingClassId && e.Status == "ACTIVE")
            .OrderBy((e, s) => s.StudentNo)
            .Select((e, s) => new { s.Id, s.StudentNo, s.Name }).ToListAsync();
        if (students.Count == 0) return [];
        var ids = students.Select(x => x.Id).ToList();
        var scores = await db.Queryable<SchoolExamScore>().Where(x => x.ExamId == exam.Id && ids.Contains(x.StudentId)).ToListAsync();
        var map = scores.ToDictionary(x => x.StudentId);
        return students.Select(x =>
        {
            map.TryGetValue(x.Id, out var score);
            return new SchoolTeacherExamScoreDto
            {
                StudentId = x.Id,
                StudentNo = x.StudentNo,
                StudentName = x.Name,
                Score = score?.Score,
                Remark = score?.Remark
            };
        }).ToList();
    }

    public async Task SaveTeacherExamScoresAsync(Guid userId, SaveTeacherExamScoresInput input)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, input.SchoolId);
        var exam = await EnsureTeacherExamAsync(teacher, input.ExamId);
        if (await db.Queryable<SchoolCourseGrade>().AnyAsync(x => x.TeachingClassId == exam.TeachingClassId && x.Status != "DRAFT"))
            throw new UserFriendlyException("课程成绩已提交或发布，不能再修改原始考试成绩。");
        var studentIds = input.Items.Select(x => x.StudentId).Distinct().ToList();
        if (studentIds.Count != input.Items.Count) throw new UserFriendlyException("成绩列表包含重复学生。");
        if (input.Items.Any(x => x.Score < 0 || x.Score > exam.MaxScore)) throw new UserFriendlyException($"考试成绩必须在 0 到 {exam.MaxScore} 之间。");
        var validIds = await db.Queryable<SchoolTeachingClassStudent>()
            .Where(x => x.TeachingClassId == exam.TeachingClassId && x.Status == "ACTIVE" && studentIds.Contains(x.StudentId))
            .Select(x => x.StudentId).ToListAsync();
        if (validIds.Count != studentIds.Count) throw new UserFriendlyException("成绩列表包含不属于当前教学班的学生。");
        var existing = await db.Queryable<SchoolExamScore>().Where(x => x.ExamId == exam.Id && studentIds.Contains(x.StudentId)).ToListAsync();
        var map = existing.ToDictionary(x => x.StudentId);
        var now = DateTime.UtcNow;
        var inserts = new List<SchoolExamScore>();
        foreach (var item in input.Items)
        {
            if (map.TryGetValue(item.StudentId, out var row))
            {
                row.Score = item.Score;
                row.Remark = Optional(item.Remark);
                row.UpdatedAt = now;
            }
            else
            {
                inserts.Add(new SchoolExamScore
                {
                    Id = IdGenerator.New(), ExamId = exam.Id, StudentId = item.StudentId,
                    Score = item.Score, Remark = Optional(item.Remark), CreatedAt = now
                });
            }
        }
        if (existing.Count > 0) await db.Updateable(existing).ExecuteCommandAsync();
        if (inserts.Count > 0) await db.Insertable(inserts).ExecuteCommandAsync();
    }

    public async Task<PageResult<SchoolTeacherCourseGradeDto>> GetTeacherCourseGradesAsync(Guid userId, SchoolTeacherGradeQuery input)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, input.SchoolId);
        var classIds = await db.Queryable<SchoolTeachingClass>()
            .Where(x => x.TeacherId == teacher.Id)
            .WhereIF(input.TermId.HasValue, x => x.TermId == input.TermId.Value)
            .WhereIF(input.TeachingClassId.HasValue, x => x.Id == input.TeachingClassId.Value)
            .Select(x => x.Id)
            .ToListAsync();
        if (classIds.Count == 0) return new PageResult<SchoolTeacherCourseGradeDto>([], 0, input.PageIndex, input.PageSize);

        var status = NormalizeOptional(input.Status);
        var query = db.Queryable<SchoolTeachingClassStudent>()
            .InnerJoin<SchoolStudent>((e, s) => e.StudentId == s.Id)
            .LeftJoin<SchoolCourseGrade>((e, s, g) => g.TeachingClassId == e.TeachingClassId && g.StudentId == e.StudentId)
            .Where((e, s, g) => e.Status == "ACTIVE" && classIds.Contains(e.TeachingClassId))
            .WhereIF(status != null && status != "EMPTY", (e, s, g) => g.Status == status)
            .WhereIF(status == "EMPTY", (e, s, g) => g.Id == Guid.Empty)
            .OrderBy((e, s, g) => s.StudentNo)
            .Select((e, s, g) => new SchoolTeacherCourseGradeDto
            {
                Id = g.Id == Guid.Empty ? null : g.Id,
                TeachingClassId = e.TeachingClassId,
                StudentId = s.Id,
                StudentNo = s.StudentNo,
                StudentName = s.Name,
                UsualScore = g.UsualScore,
                MidtermScore = g.MidtermScore,
                FinalScore = g.FinalScore,
                TotalScore = g.TotalScore,
                GradePoint = g.GradePoint,
                Status = g.Status ?? "EMPTY"
            });
        return await PageAsync(query, input);
    }

    public async Task SaveTeacherCourseGradeAsync(Guid userId, SaveTeacherCourseGradeInput input)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, input.SchoolId);
        var teachingClass = await db.Queryable<SchoolTeachingClass>()
            .Where(x => x.Id == input.TeachingClassId && x.TeacherId == teacher.Id && x.SchoolId == teacher.SchoolId)
            .FirstAsync();
        if (teachingClass == null) throw new UserFriendlyException("教学班不存在或不属于当前教师。");
        if (!await db.Queryable<SchoolTeachingClassStudent>().AnyAsync(x =>
                x.TeachingClassId == teachingClass.Id && x.StudentId == input.StudentId && x.Status == "ACTIVE"))
            throw new UserFriendlyException("学生不在当前教学班。");

        var scheme = await db.Queryable<SchoolGradeScheme>().Where(x => x.TeachingClassId == teachingClass.Id).FirstAsync()
                     ?? new SchoolGradeScheme { UsualWeight = 30, MidtermWeight = 20, FinalWeight = 50 };
        var total = Math.Round(
            input.UsualScore * scheme.UsualWeight / 100m +
            input.MidtermScore * scheme.MidtermWeight / 100m +
            input.FinalScore * scheme.FinalWeight / 100m, 2);
        var existing = await db.Queryable<SchoolCourseGrade>()
            .Where(x => x.TeachingClassId == teachingClass.Id && x.StudentId == input.StudentId)
            .FirstAsync();
        if (existing != null && existing.Status != "DRAFT")
            throw new UserFriendlyException("成绩已提交或发布，不能直接修改。");

        var now = DateTime.UtcNow;
        if (existing == null)
        {
            await db.Insertable(new SchoolCourseGrade
            {
                Id = IdGenerator.New(), SchoolId = teacher.SchoolId, TermId = teachingClass.TermId,
                TeachingClassId = teachingClass.Id, StudentId = input.StudentId,
                UsualScore = input.UsualScore, MidtermScore = input.MidtermScore, FinalScore = input.FinalScore,
                TotalScore = total, GradePoint = input.GradePoint, Status = "DRAFT", CreatedAt = now
            }).ExecuteCommandAsync();
        }
        else
        {
            await db.Updateable<SchoolCourseGrade>()
                .SetColumns(x => new SchoolCourseGrade
                {
                    UsualScore = input.UsualScore,
                    MidtermScore = input.MidtermScore,
                    FinalScore = input.FinalScore,
                    TotalScore = total,
                    GradePoint = input.GradePoint,
                    UpdatedAt = now
                })
                .Where(x => x.Id == existing.Id)
                .ExecuteCommandAsync();
        }
    }

    public async Task SubmitTeacherCourseGradesAsync(Guid userId, SubmitTeacherGradesInput input)
    {
        var (_, teacher) = await ResolveTeacherAsync(userId, input.SchoolId);
        var teachingClass = await db.Queryable<SchoolTeachingClass>()
            .Where(x => x.Id == input.TeachingClassId && x.TeacherId == teacher.Id && x.SchoolId == teacher.SchoolId)
            .FirstAsync();
        if (teachingClass == null) throw new UserFriendlyException("教学班不存在或不属于当前教师。");

        var studentCount = await db.Queryable<SchoolTeachingClassStudent>()
            .CountAsync(x => x.TeachingClassId == teachingClass.Id && x.Status == "ACTIVE");
        var draftCount = await db.Queryable<SchoolCourseGrade>()
            .CountAsync(x => x.TeachingClassId == teachingClass.Id && x.Status == "DRAFT");
        if (studentCount == 0) throw new UserFriendlyException("教学班没有在读学生。");
        if (draftCount != studentCount) throw new UserFriendlyException("仍有学生成绩未录入，不能提交。");

        var now = DateTime.UtcNow;
        await db.Updateable<SchoolCourseGrade>()
            .SetColumns(x => new SchoolCourseGrade { Status = "SUBMITTED", SubmittedAt = now, UpdatedAt = now })
            .Where(x => x.TeachingClassId == teachingClass.Id && x.Status == "DRAFT")
            .ExecuteCommandAsync();
    }

    private async Task<(SchoolAccountBinding Binding, SchoolStudent Student)> ResolveStudentAsync(Guid userId, Guid? schoolId)
    {
        var binding = await ResolveBindingAsync(userId, "STUDENT", schoolId);
        var student = await db.Queryable<SchoolStudent>().Where(x => x.Id == binding.SubjectId && x.SchoolId == binding.SchoolId && x.Enabled).FirstAsync();
        if (student == null) throw new UserFriendlyException("绑定学生不存在或已停用。");
        return (binding, student);
    }

    private async Task<(SchoolAccountBinding Binding, SchoolTeacher Teacher)> ResolveTeacherAsync(Guid userId, Guid? schoolId)
    {
        var binding = await ResolveBindingAsync(userId, "TEACHER", schoolId);
        var teacher = await db.Queryable<SchoolTeacher>().Where(x => x.Id == binding.SubjectId && x.SchoolId == binding.SchoolId && x.Enabled).FirstAsync();
        if (teacher == null) throw new UserFriendlyException("绑定教师不存在或已停用。");
        return (binding, teacher);
    }

    private async Task<SchoolAccountBinding> ResolveBindingAsync(Guid userId, string type, Guid? schoolId)
    {
        var rows = await db.Queryable<SchoolAccountBinding>()
            .Where(x => x.UserId == userId && x.SubjectType == type && x.Enabled)
            .WhereIF(schoolId.HasValue, x => x.SchoolId == schoolId.Value)
            .ToListAsync();
        if (rows.Count == 0) throw new UserFriendlyException(type == "TEACHER" ? "当前账号未绑定教师身份。" : "当前账号未绑定学生身份。");
        if (rows.Count > 1 && !schoolId.HasValue) throw new UserFriendlyException("当前账号绑定多个学校，请指定 schoolId。");
        return rows[0];
    }

    private async Task<List<Guid>> GetStudentTeachingClassIdsAsync(Guid studentId, Guid? termId)
    {
        return await db.Queryable<SchoolTeachingClassStudent>()
            .InnerJoin<SchoolTeachingClass>((e, c) => e.TeachingClassId == c.Id)
            .Where((e, c) => e.StudentId == studentId && e.Status == "ACTIVE")
            .WhereIF(termId.HasValue, (e, c) => c.TermId == termId.Value)
            .Select((e, c) => c.Id).ToListAsync();
    }

    private Task<List<SchoolPortalScheduleDto>> QuerySchedule(List<Guid>? teachingClassIds, Guid? teacherId, DateOnly startDate, DateOnly endDate)
    {
        return db.Queryable<SchoolClassSession>()
            .InnerJoin<SchoolTeachingClass>((s, c) => s.TeachingClassId == c.Id)
            .InnerJoin<SchoolCourseOffering>((s, c, o) => c.OfferingId == o.Id)
            .InnerJoin<SchoolCourse>((s, c, o, course) => o.CourseId == course.Id)
            .InnerJoin<SchoolTeacher>((s, c, o, course, teacher) => c.TeacherId == teacher.Id)
            .InnerJoin<SchoolClassroom>((s, c, o, course, teacher, room) => s.ClassroomId == room.Id)
            .Where((s, c, o, course, teacher, room) => s.SessionDate >= startDate && s.SessionDate <= endDate)
            .WhereIF(teachingClassIds != null, (s, c, o, course, teacher, room) => teachingClassIds!.Contains(c.Id))
            .WhereIF(teacherId.HasValue, (s, c, o, course, teacher, room) => c.TeacherId == teacherId.Value)
            .OrderBy((s, c, o, course, teacher, room) => s.SessionDate)
            .OrderBy((s, c, o, course, teacher, room) => s.StartSection)
            .Select((s, c, o, course, teacher, room) => new SchoolPortalScheduleDto
            {
                SessionId = s.Id, TeachingClassId = c.Id, SessionDate = s.SessionDate,
                StartSection = s.StartSection, EndSection = s.EndSection, TeachingClassName = c.Name,
                CourseName = course.Name, TeacherName = teacher.Name, ClassroomName = room.Name, Status = s.Status
            }).ToListAsync();
    }

    private async Task<SchoolClassSession> EnsureTeacherSessionAsync(SchoolTeacher teacher, Guid sessionId)
    {
        var session = await db.Queryable<SchoolClassSession>()
            .InnerJoin<SchoolTeachingClass>((s, c) => s.TeachingClassId == c.Id)
            .Where((s, c) => s.Id == sessionId && s.SchoolId == teacher.SchoolId && c.TeacherId == teacher.Id)
            .Select((s, c) => s).FirstAsync();
        return session ?? throw new UserFriendlyException("课次不存在或不属于当前教师。");
    }

    private async Task<SchoolExam> EnsureTeacherExamAsync(SchoolTeacher teacher, Guid examId)
    {
        var exam = await db.Queryable<SchoolExam>()
            .InnerJoin<SchoolTeachingClass>((e, c) => e.TeachingClassId == c.Id)
            .Where((e, c) => e.Id == examId && e.SchoolId == teacher.SchoolId && c.TeacherId == teacher.Id)
            .Select((e, c) => e).FirstAsync();
        return exam ?? throw new UserFriendlyException("考试不存在或不属于当前教师任课班级。");
    }

    private async Task<SchoolDormitoryInfoDto?> GetCurrentDormitoryAsync(SchoolStudent student)
    {
        return await db.Queryable<SchoolDormitoryAssignment>()
            .InnerJoin<SchoolDormitoryBed>((a, bed) => a.BedId == bed.Id)
            .InnerJoin<SchoolDormitoryRoom>((a, bed, room) => bed.RoomId == room.Id)
            .InnerJoin<SchoolDormitoryBuilding>((a, bed, room, building) => room.BuildingId == building.Id)
            .Where((a, bed, room, building) => a.StudentId == student.Id && a.Status == "ACTIVE")
            .Select((a, bed, room, building) => new SchoolDormitoryInfoDto
            {
                AssignmentId = a.Id, BuildingName = building.Name, RoomName = room.Name, BedNo = bed.BedNo,
                CheckInDate = a.CheckInDate, CheckOutDate = a.CheckOutDate, Status = a.Status
            }).FirstAsync();
    }

    private async Task SyncApprovedLeaveAttendanceAsync(SchoolLeaveRequest request, DateTime now)
    {
        var classIds = await GetStudentTeachingClassIdsAsync(request.StudentId, null);
        if (classIds.Count == 0) return;
        var sessions = await db.Queryable<SchoolClassSession>()
            .Where(x => x.SchoolId == request.SchoolId && classIds.Contains(x.TeachingClassId) &&
                        x.SessionDate >= request.StartDate && x.SessionDate <= request.EndDate)
            .ToListAsync();
        if (sessions.Count == 0) return;
        var sessionIds = sessions.Select(x => x.Id).ToList();
        var existing = await db.Queryable<SchoolAttendanceRecord>()
            .Where(x => x.StudentId == request.StudentId && sessionIds.Contains(x.SessionId)).ToListAsync();
        var existingMap = existing.ToDictionary(x => x.SessionId);
        var inserts = sessions.Where(x => !existingMap.ContainsKey(x.Id)).Select(x => new SchoolAttendanceRecord
        {
            Id = IdGenerator.New(), SchoolId = request.SchoolId, SessionId = x.Id, StudentId = request.StudentId,
            Status = "LEAVE", Remark = "已批准请假自动同步", RecordedAt = now
        }).ToList();
        if (existing.Count > 0)
        {
            existing.ForEach(x => { x.Status = "LEAVE"; x.Remark = "已批准请假自动同步"; x.UpdatedAt = now; });
            await db.Updateable(existing).ExecuteCommandAsync();
        }
        if (inserts.Count > 0) await db.Insertable(inserts).ExecuteCommandAsync();
    }

    private async Task<PageResult<T>> PageAsync<T>(ISugarQueryable<T> query, PageRequest input)
    {
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<T>(items, total.Value, input.PageIndex, input.PageSize);
    }

    private static void ValidateDateRange(DateOnly startDate, DateOnly endDate)
    {
        if (startDate == default || endDate == default) throw new UserFriendlyException("开始日期和结束日期不能为空。");
        if (endDate < startDate) throw new UserFriendlyException("结束日期不能早于开始日期。");
        if (endDate.DayNumber - startDate.DayNumber > 62) throw new UserFriendlyException("单次课表查询范围不能超过 63 天。");
    }

    private static string NormalizeAttendanceStatus(string value)
    {
        var status = Normalize(value);
        if (status is not ("NORMAL" or "LATE" or "EARLY" or "ABSENT" or "LEAVE"))
            throw new UserFriendlyException("考勤状态不正确。");
        return status;
    }

    private static string Normalize(string value) => Require(value, "值不能为空。").ToUpperInvariant();
    private static string? NormalizeOptional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim().ToUpperInvariant();
    private static string Require(string value, string message) => string.IsNullOrWhiteSpace(value) ? throw new UserFriendlyException(message) : value.Trim();
    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

