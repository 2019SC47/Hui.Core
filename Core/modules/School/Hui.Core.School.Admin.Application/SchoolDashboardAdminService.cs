using Hui.Core.School.Entities;
using Hui.Core.Paging;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.School.Admin;

public sealed class SchoolDashboardAdminService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<SchoolAdminDashboardDto> GetAsync(Guid schoolId)
    {
        var school = await db.Queryable<SchoolInfo>().Where(x => x.Id == schoolId).FirstAsync();
        if (school == null) throw new UserFriendlyException("学校不存在。");
        var term = await db.Queryable<SchoolTerm>().Where(x => x.SchoolId == schoolId && x.IsCurrent && x.Enabled).FirstAsync();
        var termId = term?.Id;
        var today = DateOnly.FromDateTime(DateTime.Today);
        var bedCount = await db.Queryable<SchoolDormitoryBed>().CountAsync(x => x.SchoolId == schoolId && x.Enabled);
        var occupiedBedCount = await db.Queryable<SchoolDormitoryAssignment>().CountAsync(x => x.SchoolId == schoolId && x.Status == "ACTIVE");
        var grades = await db.Queryable<SchoolCourseGrade>()
            .Where(x => x.SchoolId == schoolId)
            .WhereIF(termId.HasValue, x => x.TermId == termId.Value)
            .Select(x => x.Status).ToListAsync();
        var teachingClassQuery = db.Queryable<SchoolTeachingClass>()
            .Where(x => x.SchoolId == schoolId && x.Status == "ACTIVE")
            .WhereIF(termId.HasValue, x => x.TermId == termId.Value);
        var examQuery = db.Queryable<SchoolExam>()
            .Where(x => x.SchoolId == schoolId && x.StartTime >= DateTime.UtcNow)
            .WhereIF(termId.HasValue, x => x.TermId == termId.Value);
        return new SchoolAdminDashboardDto
        {
            SchoolId = school.Id,
            SchoolName = school.Name,
            CurrentTermId = termId,
            CurrentTermName = term?.Name,
            DepartmentCount = await db.Queryable<SchoolDepartment>().CountAsync(x => x.SchoolId == schoolId && x.Enabled),
            TeacherCount = await db.Queryable<SchoolTeacher>().CountAsync(x => x.SchoolId == schoolId && x.Enabled),
            StudentCount = await db.Queryable<SchoolStudent>().CountAsync(x => x.SchoolId == schoolId && x.Enabled),
            CourseCount = await db.Queryable<SchoolCourse>().CountAsync(x => x.SchoolId == schoolId && x.Enabled),
            ActiveTeachingClassCount = await teachingClassQuery.CountAsync(),
            TodaySessionCount = await db.Queryable<SchoolClassSession>().CountAsync(x => x.SchoolId == schoolId && x.SessionDate == today && x.Status != "CANCELLED"),
            PendingLeaveCount = await db.Queryable<SchoolLeaveRequest>().CountAsync(x => x.SchoolId == schoolId && x.Status == "PENDING"),
            UpcomingExamCount = await examQuery.CountAsync(),
            DormitoryBedCount = bedCount,
            OccupiedDormitoryBedCount = occupiedBedCount,
            DormitoryOccupancyRate = bedCount == 0 ? 0 : Math.Round(occupiedBedCount * 100m / bedCount, 2),
            DraftGradeCount = grades.Count(x => x == "DRAFT"),
            SubmittedGradeCount = grades.Count(x => x == "SUBMITTED"),
            PublishedGradeCount = grades.Count(x => x == "PUBLISHED")
        };
    }

    public async Task<List<SchoolDepartmentStatsDto>> GetDepartmentStatsAsync(Guid schoolId, Guid? termId)
    {
        var departments = await db.Queryable<SchoolDepartment>()
            .Where(x => x.SchoolId == schoolId && x.Enabled)
            .OrderBy(x => x.Sort)
            .ToListAsync();
        var majors = await db.Queryable<SchoolMajor>().Where(x => x.SchoolId == schoolId && x.Enabled).ToListAsync();
        var teachers = await db.Queryable<SchoolTeacher>().Where(x => x.SchoolId == schoolId && x.Enabled).ToListAsync();
        var students = await db.Queryable<SchoolStudent>().Where(x => x.SchoolId == schoolId && x.Enabled).ToListAsync();
        var courses = await db.Queryable<SchoolCourse>().Where(x => x.SchoolId == schoolId && x.Enabled).ToListAsync();
        var offerings = await db.Queryable<SchoolCourseOffering>()
            .Where(x => x.SchoolId == schoolId)
            .WhereIF(termId.HasValue, x => x.TermId == termId.Value)
            .Select(x => new { x.Id, x.DepartmentId }).ToListAsync();
        var offeringIds = offerings.Select(x => x.Id).ToList();
        List<Guid> teachingClasses = offeringIds.Count == 0
            ? []
            : await db.Queryable<SchoolTeachingClass>()
                .Where(x => offeringIds.Contains(x.OfferingId))
                .Select(x => x.OfferingId).ToListAsync();
        var classCountMap = teachingClasses.GroupBy(x => x).ToDictionary(x => x.Key, x => x.Count());
        var teachingClassCountByDepartment = offerings
            .GroupBy(x => x.DepartmentId)
            .ToDictionary(x => x.Key, x => x.Sum(y => classCountMap.GetValueOrDefault(y.Id)));

        return departments.Select(x => new SchoolDepartmentStatsDto
        {
            DepartmentId = x.Id,
            DepartmentCode = x.Code,
            DepartmentName = x.Name,
            MajorCount = majors.Count(y => y.DepartmentId == x.Id),
            TeacherCount = teachers.Count(y => y.DepartmentId == x.Id),
            StudentCount = students.Count(y => y.DepartmentId == x.Id),
            CourseCount = courses.Count(y => y.DepartmentId == x.Id),
            TeachingClassCount = teachingClassCountByDepartment.GetValueOrDefault(x.Id)
        }).ToList();
    }

    public async Task<List<SchoolMajorStatsDto>> GetMajorStatsAsync(Guid schoolId, Guid? termId)
    {
        var majors = await db.Queryable<SchoolMajor>()
            .InnerJoin<SchoolDepartment>((m, d) => m.DepartmentId == d.Id)
            .Where((m, d) => m.SchoolId == schoolId && m.Enabled)
            .OrderBy((m, d) => d.Sort)
            .OrderBy((m, d) => m.Code)
            .Select((m, d) => new { m.Id, m.DepartmentId, m.Code, m.Name, DepartmentName = d.Name })
            .ToListAsync();
        var students = await db.Queryable<SchoolStudent>()
            .Where(x => x.SchoolId == schoolId && x.Enabled)
            .Select(x => new { x.Id, x.MajorId }).ToListAsync();
        var classes = await db.Queryable<SchoolClass>()
            .Where(x => x.SchoolId == schoolId && x.Enabled)
            .Select(x => x.MajorId).ToListAsync();
        var grades = await db.Queryable<SchoolCourseGrade>()
            .InnerJoin<SchoolStudent>((g, s) => g.StudentId == s.Id)
            .Where((g, s) => g.SchoolId == schoolId && g.Status == "PUBLISHED")
            .WhereIF(termId.HasValue, (g, s) => g.TermId == termId.Value)
            .Select((g, s) => new { s.MajorId, g.TotalScore }).ToListAsync();

        return majors.Select(x =>
        {
            var majorGrades = grades.Where(y => y.MajorId == x.Id).ToList();
            return new SchoolMajorStatsDto
            {
                MajorId = x.Id,
                DepartmentId = x.DepartmentId,
                DepartmentName = x.DepartmentName,
                MajorCode = x.Code,
                MajorName = x.Name,
                StudentCount = students.Count(y => y.MajorId == x.Id),
                ClassCount = classes.Count(y => y == x.Id),
                PublishedGradeCount = majorGrades.Count,
                AveragePublishedScore = majorGrades.Count == 0 ? null : Math.Round(majorGrades.Average(y => y.TotalScore), 2)
            };
        }).ToList();
    }

    public async Task<SchoolTermOperationDto> GetTermOperationAsync(Guid schoolId, Guid? termId)
    {
        var term = termId.HasValue
            ? await db.Queryable<SchoolTerm>().Where(x => x.Id == termId.Value && x.SchoolId == schoolId).FirstAsync()
            : await db.Queryable<SchoolTerm>().Where(x => x.SchoolId == schoolId && x.IsCurrent && x.Enabled).FirstAsync();
        if (term == null) throw new UserFriendlyException("学期不存在，且当前学校未设置当前学期。");

        var teachingClassIds = await db.Queryable<SchoolTeachingClass>()
            .Where(x => x.SchoolId == schoolId && x.TermId == term.Id)
            .Select(x => x.Id).ToListAsync();
        List<Guid> sessionIds = teachingClassIds.Count == 0
            ? []
            : await db.Queryable<SchoolClassSession>()
                .Where(x => x.SchoolId == schoolId && x.TermId == term.Id)
                .Select(x => x.Id).ToListAsync();
        var grades = await db.Queryable<SchoolCourseGrade>()
            .Where(x => x.SchoolId == schoolId && x.TermId == term.Id)
            .Select(x => x.Status).ToListAsync();

        return new SchoolTermOperationDto
        {
            SchoolId = schoolId,
            TermId = term.Id,
            TermName = term.Name,
            StartDate = term.StartDate,
            EndDate = term.EndDate,
            OfferingCount = await db.Queryable<SchoolCourseOffering>().CountAsync(x => x.SchoolId == schoolId && x.TermId == term.Id),
            TeachingClassCount = teachingClassIds.Count,
            EnrolledStudentCount = teachingClassIds.Count == 0 ? 0 : await db.Queryable<SchoolTeachingClassStudent>()
                .CountAsync(x => teachingClassIds.Contains(x.TeachingClassId) && x.Status == "ACTIVE"),
            ScheduleCount = await db.Queryable<SchoolSchedule>().CountAsync(x => x.SchoolId == schoolId && x.TermId == term.Id),
            SessionCount = sessionIds.Count,
            CompletedSessionCount = await db.Queryable<SchoolClassSession>().CountAsync(x => x.SchoolId == schoolId && x.TermId == term.Id && x.Status == "COMPLETED"),
            CancelledSessionCount = await db.Queryable<SchoolClassSession>().CountAsync(x => x.SchoolId == schoolId && x.TermId == term.Id && x.Status == "CANCELLED"),
            AttendanceRecordCount = sessionIds.Count == 0 ? 0 : await db.Queryable<SchoolAttendanceRecord>().CountAsync(x => sessionIds.Contains(x.SessionId)),
            ExamCount = await db.Queryable<SchoolExam>().CountAsync(x => x.SchoolId == schoolId && x.TermId == term.Id),
            DraftGradeCount = grades.Count(x => x == "DRAFT"),
            SubmittedGradeCount = grades.Count(x => x == "SUBMITTED"),
            PublishedGradeCount = grades.Count(x => x == "PUBLISHED"),
            PendingLeaveCount = await db.Queryable<SchoolLeaveRequest>().CountAsync(x => x.SchoolId == schoolId && x.Status == "PENDING")
        };
    }

    public async Task<List<SchoolStudentWarningDto>> GetStudentWarningsAsync(SchoolStudentWarningQuery input)
    {
        input.AbsenceThreshold = Math.Clamp(input.AbsenceThreshold, 1, 100);
        input.FailedCourseThreshold = Math.Clamp(input.FailedCourseThreshold, 1, 100);
        var term = input.TermId.HasValue
            ? await db.Queryable<SchoolTerm>().Where(x => x.Id == input.TermId.Value && x.SchoolId == input.SchoolId).FirstAsync()
            : await db.Queryable<SchoolTerm>().Where(x => x.SchoolId == input.SchoolId && x.IsCurrent && x.Enabled).FirstAsync();
        if (term == null) throw new UserFriendlyException("学期不存在，且当前学校未设置当前学期。");

        var students = await db.Queryable<SchoolStudent>()
            .InnerJoin<SchoolDepartment>((s, d) => s.DepartmentId == d.Id)
            .InnerJoin<SchoolMajor>((s, d, m) => s.MajorId == m.Id)
            .InnerJoin<SchoolClass>((s, d, m, c) => s.ClassId == c.Id)
            .Where((s, d, m, c) => s.SchoolId == input.SchoolId && s.Enabled)
            .Select((s, d, m, c) => new
            {
                s.Id,
                s.StudentNo,
                s.Name,
                DepartmentName = d.Name,
                MajorName = m.Name,
                ClassName = c.Name
            }).ToListAsync();
        if (students.Count == 0) return [];
        var studentIds = students.Select(x => x.Id).ToList();

        var sessionIds = await db.Queryable<SchoolClassSession>()
            .Where(x => x.SchoolId == input.SchoolId && x.TermId == term.Id)
            .Select(x => x.Id).ToListAsync();
        List<Guid> absenceRows = sessionIds.Count == 0
            ? []
            : await db.Queryable<SchoolAttendanceRecord>()
                .Where(x => studentIds.Contains(x.StudentId) && sessionIds.Contains(x.SessionId) && x.Status == "ABSENT")
                .Select(x => x.StudentId).ToListAsync();
        var absenceMap = absenceRows.GroupBy(x => x).ToDictionary(x => x.Key, x => x.Count());

        var failedRows = await db.Queryable<SchoolCourseGrade>()
            .Where(x => x.SchoolId == input.SchoolId && x.TermId == term.Id && studentIds.Contains(x.StudentId) &&
                        x.Status == "PUBLISHED" && x.TotalScore < 60)
            .Select(x => x.StudentId).ToListAsync();
        var failedMap = failedRows.GroupBy(x => x).ToDictionary(x => x.Key, x => x.Count());

        return students.Select(student =>
        {
            var absenceCount = absenceMap.GetValueOrDefault(student.Id);
            var failedCount = failedMap.GetValueOrDefault(student.Id);
            var reasons = new List<string>();
            if (absenceCount >= input.AbsenceThreshold) reasons.Add($"缺勤 {absenceCount} 次");
            if (failedCount >= input.FailedCourseThreshold) reasons.Add($"不及格课程 {failedCount} 门");
            return new SchoolStudentWarningDto
            {
                StudentId = student.Id,
                StudentNo = student.StudentNo,
                StudentName = student.Name,
                DepartmentName = student.DepartmentName,
                MajorName = student.MajorName,
                ClassName = student.ClassName,
                AbsenceCount = absenceCount,
                FailedCourseCount = failedCount,
                Reasons = reasons
            };
        })
        .Where(x => x.Reasons.Count > 0)
        .OrderByDescending(x => x.AbsenceCount + x.FailedCourseCount)
        .ThenBy(x => x.StudentNo)
        .ToList();
    }

    public async Task<SchoolStudentAcademicRecordDto> GetStudentAcademicRecordAsync(Guid schoolId, Guid studentId)
    {
        var student = await db.Queryable<SchoolStudent>()
            .InnerJoin<SchoolDepartment>((s, d) => s.DepartmentId == d.Id)
            .InnerJoin<SchoolMajor>((s, d, m) => s.MajorId == m.Id)
            .InnerJoin<SchoolGrade>((s, d, m, g) => s.GradeId == g.Id)
            .InnerJoin<SchoolClass>((s, d, m, g, c) => s.ClassId == c.Id)
            .Where((s, d, m, g, c) => s.Id == studentId && s.SchoolId == schoolId)
            .Select((s, d, m, g, c) => new
            {
                s.Id, s.StudentNo, s.Name, s.EnrollmentYear, s.EnrollmentDate, s.GraduationDate, s.Status,
                DepartmentName = d.Name, MajorName = m.Name, GradeName = g.Name, ClassName = c.Name
            }).FirstAsync();
        if (student == null) throw new UserFriendlyException("学生不存在。");

        var courses = await db.Queryable<SchoolCourseGrade>()
            .InnerJoin<SchoolTeachingClass>((g, tc) => g.TeachingClassId == tc.Id)
            .InnerJoin<SchoolCourseOffering>((g, tc, o) => tc.OfferingId == o.Id)
            .InnerJoin<SchoolCourse>((g, tc, o, course) => o.CourseId == course.Id)
            .InnerJoin<SchoolTeacher>((g, tc, o, course, teacher) => tc.TeacherId == teacher.Id)
            .InnerJoin<SchoolTerm>((g, tc, o, course, teacher, term) => g.TermId == term.Id)
            .Where((g, tc, o, course, teacher, term) => g.StudentId == studentId && g.Status == "PUBLISHED")
            .OrderBy((g, tc, o, course, teacher, term) => term.StartDate, OrderByType.Desc)
            .OrderBy((g, tc, o, course, teacher, term) => course.Code)
            .Select((g, tc, o, course, teacher, term) => new SchoolStudentAcademicCourseDto
            {
                TermId = term.Id, TermName = term.Name, TeachingClassId = tc.Id, TeachingClassName = tc.Name,
                CourseCode = course.Code, CourseName = course.Name, Credits = course.Credits,
                TeacherName = teacher.Name, TotalScore = g.TotalScore, GradePoint = g.GradePoint,
                PublishedAt = g.PublishedAt
            }).ToListAsync();

        var attendance = await db.Queryable<SchoolAttendanceRecord>()
            .InnerJoin<SchoolClassSession>((a, session) => a.SessionId == session.Id)
            .Where((a, session) => a.StudentId == studentId && (a.Status == "ABSENT" || a.Status == "LEAVE"))
            .Select((a, session) => new { session.TermId, a.Status })
            .ToListAsync();
        var termNames = courses.GroupBy(x => x.TermId).ToDictionary(x => x.Key, x => x.First().TermName);
        var gpaCourses = courses.Where(x => x.GradePoint.HasValue && x.Credits > 0).ToList();
        var gpaCredits = gpaCourses.Sum(x => x.Credits);
        var termIds = courses.Select(x => x.TermId).Concat(attendance.Select(x => x.TermId)).Distinct().ToList();
        if (termIds.Count > 0)
        {
            var missingTermIds = termIds.Where(x => !termNames.ContainsKey(x)).ToList();
            if (missingTermIds.Count > 0)
            {
                var missingTerms = await db.Queryable<SchoolTerm>()
                    .Where(x => missingTermIds.Contains(x.Id))
                    .Select(x => new { x.Id, x.Name }).ToListAsync();
                foreach (var term in missingTerms) termNames[term.Id] = term.Name;
            }
        }

        var terms = termIds.Select(termId =>
        {
            var termCourses = courses.Where(x => x.TermId == termId).ToList();
            var termGpaCourses = termCourses.Where(x => x.GradePoint.HasValue && x.Credits > 0).ToList();
            var termGpaCredits = termGpaCourses.Sum(x => x.Credits);
            return new SchoolStudentAcademicTermDto
            {
                TermId = termId,
                TermName = termNames.GetValueOrDefault(termId) ?? string.Empty,
                CourseCount = termCourses.Count,
                Credits = termCourses.Sum(x => x.Credits),
                AverageScore = termCourses.Count == 0 ? null : Math.Round(termCourses.Average(x => x.TotalScore), 2),
                WeightedGpa = termGpaCredits <= 0 ? null : Math.Round(termGpaCourses.Sum(x => x.Credits * x.GradePoint!.Value) / termGpaCredits, 2),
                AbsenceCount = attendance.Count(x => x.TermId == termId && x.Status == "ABSENT")
            };
        }).ToList();

        return new SchoolStudentAcademicRecordDto
        {
            StudentId = student.Id,
            StudentNo = student.StudentNo,
            StudentName = student.Name,
            DepartmentName = student.DepartmentName,
            MajorName = student.MajorName,
            GradeName = student.GradeName,
            ClassName = student.ClassName,
            EnrollmentYear = student.EnrollmentYear,
            EnrollmentDate = student.EnrollmentDate,
            GraduationDate = student.GraduationDate,
            Status = student.Status,
            PublishedCourseCount = courses.Count,
            PublishedCredits = courses.Sum(x => x.Credits),
            AverageScore = courses.Count == 0 ? null : Math.Round(courses.Average(x => x.TotalScore), 2),
            WeightedGpa = gpaCredits <= 0 ? null : Math.Round(gpaCourses.Sum(x => x.Credits * x.GradePoint!.Value) / gpaCredits, 2),
            AbsenceCount = attendance.Count(x => x.Status == "ABSENT"),
            LeaveCount = attendance.Count(x => x.Status == "LEAVE"),
            Terms = terms,
            Courses = courses
        };
    }

    public async Task<SchoolTeacherTeachingRecordDto> GetTeacherTeachingRecordAsync(Guid schoolId, Guid teacherId)
    {
        var teacher = await db.Queryable<SchoolTeacher>()
            .InnerJoin<SchoolDepartment>((t, d) => t.DepartmentId == d.Id)
            .Where((t, d) => t.Id == teacherId && t.SchoolId == schoolId)
            .Select((t, d) => new
            {
                t.Id, t.EmployeeNo, t.Name, t.Title, t.Status, DepartmentName = d.Name
            }).FirstAsync();
        if (teacher == null) throw new UserFriendlyException("教师不存在。");

        var classes = await db.Queryable<SchoolTeachingClass>()
            .InnerJoin<SchoolTerm>((tc, term) => tc.TermId == term.Id)
            .Where((tc, term) => tc.SchoolId == schoolId && tc.TeacherId == teacherId)
            .Select((tc, term) => new { tc.Id, tc.TermId, TermName = term.Name, term.StartDate })
            .ToListAsync();
        var classIds = classes.Select(x => x.Id).ToList();
        List<SchoolTeachingClassStudent> enrollments = classIds.Count == 0
            ? []
            : await db.Queryable<SchoolTeachingClassStudent>()
                .Where(x => classIds.Contains(x.TeachingClassId) && x.Status == "ACTIVE").ToListAsync();
        List<SchoolClassSession> sessions = classIds.Count == 0
            ? []
            : await db.Queryable<SchoolClassSession>().Where(x => classIds.Contains(x.TeachingClassId)).ToListAsync();
        List<SchoolExam> exams = classIds.Count == 0
            ? []
            : await db.Queryable<SchoolExam>().Where(x => classIds.Contains(x.TeachingClassId)).ToListAsync();
        List<SchoolCourseGrade> grades = classIds.Count == 0
            ? []
            : await db.Queryable<SchoolCourseGrade>()
                .Where(x => classIds.Contains(x.TeachingClassId) && x.Status == "PUBLISHED").ToListAsync();

        var termOrder = classes.GroupBy(x => new { x.TermId, x.TermName, x.StartDate })
            .OrderByDescending(x => x.Key.StartDate);
        var terms = termOrder.Select(group =>
        {
            var ids = group.Select(x => x.Id).ToHashSet();
            var termGrades = grades.Where(x => ids.Contains(x.TeachingClassId)).ToList();
            return new SchoolTeacherTeachingTermDto
            {
                TermId = group.Key.TermId,
                TermName = group.Key.TermName,
                TeachingClassCount = ids.Count,
                EnrollmentCount = enrollments.Count(x => ids.Contains(x.TeachingClassId)),
                SessionCount = sessions.Count(x => ids.Contains(x.TeachingClassId)),
                CompletedSessionCount = sessions.Count(x => ids.Contains(x.TeachingClassId) && x.Status == "COMPLETED"),
                ExamCount = exams.Count(x => ids.Contains(x.TeachingClassId)),
                PublishedGradeCount = termGrades.Count,
                AveragePublishedScore = termGrades.Count == 0 ? null : Math.Round(termGrades.Average(x => x.TotalScore), 2)
            };
        }).ToList();

        return new SchoolTeacherTeachingRecordDto
        {
            TeacherId = teacher.Id,
            EmployeeNo = teacher.EmployeeNo,
            TeacherName = teacher.Name,
            DepartmentName = teacher.DepartmentName,
            Title = teacher.Title,
            Status = teacher.Status,
            TeachingClassCount = classes.Count,
            EnrollmentCount = enrollments.Count,
            SessionCount = sessions.Count,
            CompletedSessionCount = sessions.Count(x => x.Status == "COMPLETED"),
            ExamCount = exams.Count,
            PublishedGradeCount = grades.Count,
            AveragePublishedScore = grades.Count == 0 ? null : Math.Round(grades.Average(x => x.TotalScore), 2),
            Terms = terms
        };
    }

    public async Task<SchoolAdminClassDetailDto> GetClassDetailAsync(Guid schoolId, Guid classId, Guid? termId)
    {
        var schoolClass = await db.Queryable<SchoolClass>()
            .InnerJoin<SchoolDepartment>((c, d) => c.DepartmentId == d.Id)
            .InnerJoin<SchoolMajor>((c, d, m) => c.MajorId == m.Id)
            .InnerJoin<SchoolGrade>((c, d, m, g) => c.GradeId == g.Id)
            .LeftJoin<SchoolTeacher>((c, d, m, g, t) => c.AdvisorTeacherId == t.Id)
            .Where((c, d, m, g, t) => c.Id == classId && c.SchoolId == schoolId)
            .Select((c, d, m, g, t) => new
            {
                c.Id, c.Code, c.Name, c.AdvisorTeacherId,
                DepartmentName = d.Name, MajorName = m.Name, GradeName = g.Name,
                AdvisorTeacherName = t.Name
            }).FirstAsync();
        if (schoolClass == null) throw new UserFriendlyException("行政班不存在。");

        var students = await db.Queryable<SchoolStudent>()
            .Where(x => x.SchoolId == schoolId && x.ClassId == classId && x.Enabled)
            .Select(x => x.Id).ToListAsync();
        var pendingLeaveCount = students.Count == 0 ? 0 : await db.Queryable<SchoolLeaveRequest>()
            .CountAsync(x => students.Contains(x.StudentId) && x.Status == "PENDING");
        var warningCount = 0;
        if (students.Count > 0)
        {
            var warningQuery = new SchoolStudentWarningQuery
            {
                SchoolId = schoolId,
                TermId = termId,
                AbsenceThreshold = 3,
                FailedCourseThreshold = 2
            };
            var warnings = await GetStudentWarningsAsync(warningQuery);
            warningCount = warnings.Count(x => students.Contains(x.StudentId));
        }

        return new SchoolAdminClassDetailDto
        {
            ClassId = schoolClass.Id,
            ClassCode = schoolClass.Code,
            ClassName = schoolClass.Name,
            DepartmentName = schoolClass.DepartmentName,
            MajorName = schoolClass.MajorName,
            GradeName = schoolClass.GradeName,
            AdvisorTeacherId = schoolClass.AdvisorTeacherId,
            AdvisorTeacherName = schoolClass.AdvisorTeacherName,
            StudentCount = students.Count,
            PendingLeaveCount = pendingLeaveCount,
            WarningStudentCount = warningCount
        };
    }

    public async Task<SchoolAdminDepartmentDetailDto> GetDepartmentDetailAsync(Guid schoolId, Guid departmentId, Guid? termId)
    {
        var department = await db.Queryable<SchoolDepartment>()
            .Where(x => x.Id == departmentId && x.SchoolId == schoolId).FirstAsync();
        if (department == null) throw new UserFriendlyException("院系不存在。");

        var departmentStats = (await GetDepartmentStatsAsync(schoolId, termId)).First(x => x.DepartmentId == departmentId);
        var majors = (await GetMajorStatsAsync(schoolId, termId)).Where(x => x.DepartmentId == departmentId).ToList();
        return new SchoolAdminDepartmentDetailDto
        {
            DepartmentId = department.Id,
            DepartmentCode = department.Code,
            DepartmentName = department.Name,
            DepartmentType = department.DepartmentType,
            MajorCount = departmentStats.MajorCount,
            TeacherCount = departmentStats.TeacherCount,
            StudentCount = departmentStats.StudentCount,
            CourseCount = departmentStats.CourseCount,
            TeachingClassCount = departmentStats.TeachingClassCount,
            Majors = majors
        };
    }

    public async Task<PageResult<SchoolTermTeachingClassDto>> GetTermTeachingClassesAsync(SchoolTermTeachingClassQuery input)
    {
        var termId = input.TermId;
        if (!termId.HasValue)
        {
            var term = await db.Queryable<SchoolTerm>()
                .Where(x => x.SchoolId == input.SchoolId && x.IsCurrent && x.Enabled).FirstAsync();
            if (term == null) throw new UserFriendlyException("当前学校未设置当前学期。");
            termId = term.Id;
        }
        else if (!await db.Queryable<SchoolTerm>().AnyAsync(x => x.Id == termId.Value && x.SchoolId == input.SchoolId))
        {
            throw new UserFriendlyException("学期不存在。");
        }

        var status = string.IsNullOrWhiteSpace(input.Status) ? null : input.Status.Trim().ToUpperInvariant();
        var query = db.Queryable<SchoolTeachingClass>()
            .InnerJoin<SchoolCourseOffering>((tc, o) => tc.OfferingId == o.Id)
            .InnerJoin<SchoolDepartment>((tc, o, d) => o.DepartmentId == d.Id)
            .InnerJoin<SchoolCourse>((tc, o, d, course) => o.CourseId == course.Id)
            .InnerJoin<SchoolTeacher>((tc, o, d, course, teacher) => tc.TeacherId == teacher.Id)
            .InnerJoin<SchoolTerm>((tc, o, d, course, teacher, term) => tc.TermId == term.Id)
            .Where((tc, o, d, course, teacher, term) => tc.SchoolId == input.SchoolId && tc.TermId == termId.Value)
            .WhereIF(input.DepartmentId.HasValue, (tc, o, d, course, teacher, term) => o.DepartmentId == input.DepartmentId.Value)
            .WhereIF(input.TeacherId.HasValue, (tc, o, d, course, teacher, term) => tc.TeacherId == input.TeacherId.Value)
            .WhereIF(status != null, (tc, o, d, course, teacher, term) => tc.Status == status)
            .OrderBy((tc, o, d, course, teacher, term) => d.Sort)
            .OrderBy((tc, o, d, course, teacher, term) => tc.Code)
            .Select((tc, o, d, course, teacher, term) => new SchoolTermTeachingClassDto
            {
                TeachingClassId = tc.Id,
                TermId = term.Id,
                TermName = term.Name,
                DepartmentId = d.Id,
                DepartmentName = d.Name,
                TeachingClassCode = tc.Code,
                TeachingClassName = tc.Name,
                CourseCode = course.Code,
                CourseName = course.Name,
                TeacherId = teacher.Id,
                TeacherName = teacher.Name,
                Capacity = tc.Capacity,
                StudentCount = SqlFunc.Subqueryable<SchoolTeachingClassStudent>()
                    .Where(x => x.TeachingClassId == tc.Id && x.Status == "ACTIVE").Count(),
                SessionCount = SqlFunc.Subqueryable<SchoolClassSession>()
                    .Where(x => x.TeachingClassId == tc.Id).Count(),
                ExamCount = SqlFunc.Subqueryable<SchoolExam>()
                    .Where(x => x.TeachingClassId == tc.Id).Count(),
                GradeRecordedCount = SqlFunc.Subqueryable<SchoolCourseGrade>()
                    .Where(x => x.TeachingClassId == tc.Id).Count(),
                Status = tc.Status
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<SchoolTermTeachingClassDto>(items, total.Value, input.PageIndex, input.PageSize);
    }
}
