using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.School.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.School.Admin;

public sealed class SchoolGraduationAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    private const string RuleVersion = "graduation-v1";

    public async Task<PageResult<SchoolTrainingPlanDto>> GetPlansAsync(SchoolTrainingPlanQuery input)
    {
        var status = input.Status?.Trim().ToUpperInvariant();
        var majorId = input.MajorId.GetValueOrDefault();
        var gradeId = input.GradeId.GetValueOrDefault();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<SchoolTrainingPlan, SchoolMajor, SchoolGrade>((plan, major, grade) => new object[]
            {
                JoinType.Inner, plan.MajorId == major.Id,
                JoinType.Inner, plan.GradeId == grade.Id
            })
            .Where((plan, major, grade) => plan.SchoolId == input.SchoolId)
            .WhereIF(input.MajorId.HasValue, (plan, major, grade) => plan.MajorId == majorId)
            .WhereIF(input.GradeId.HasValue, (plan, major, grade) => plan.GradeId == gradeId)
            .WhereIF(!string.IsNullOrWhiteSpace(status), (plan, major, grade) => plan.Status == status)
            .OrderBy((plan, major, grade) => plan.CreatedAt, OrderByType.Desc)
            .Select((plan, major, grade) => new SchoolTrainingPlanDto
            {
                Id = plan.Id,
                SchoolId = plan.SchoolId,
                MajorId = plan.MajorId,
                MajorName = major.Name,
                GradeId = plan.GradeId,
                GradeName = grade.Name,
                VersionNo = plan.VersionNo,
                RequiredCredits = plan.RequiredCredits,
                PassScore = plan.PassScore,
                Status = plan.Status,
                Revision = plan.Revision,
                PublishedAt = plan.PublishedAt,
                CreatedAt = plan.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<SchoolTrainingPlanOptionDto>> GetPlanOptionsAsync(SchoolTrainingPlanQuery input)
    {
        var status = input.Status?.Trim().ToUpperInvariant();
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<SchoolTrainingPlan, SchoolMajor, SchoolGrade>((plan, major, grade) => new object[]
            {
                JoinType.Inner, plan.MajorId == major.Id,
                JoinType.Inner, plan.GradeId == grade.Id
            })
            .Where((plan, major, grade) => plan.SchoolId == input.SchoolId)
            .WhereIF(input.Id.HasValue, (plan, major, grade) => plan.Id == input.Id!.Value)
            .WhereIF(input.MajorId.HasValue, (plan, major, grade) => plan.MajorId == input.MajorId!.Value)
            .WhereIF(input.GradeId.HasValue, (plan, major, grade) => plan.GradeId == input.GradeId!.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(status), (plan, major, grade) => plan.Status == status)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (plan, major, grade) =>
                major.Code.Contains(keyword!) || major.Name.Contains(keyword!) ||
                grade.Code.Contains(keyword!) || grade.Name.Contains(keyword!))
            .OrderBy((plan, major, grade) => plan.CreatedAt, OrderByType.Desc)
            .Select((plan, major, grade) => new SchoolTrainingPlanOptionDto
            {
                Id = plan.Id,
                SchoolId = plan.SchoolId,
                MajorId = plan.MajorId,
                MajorCode = major.Code,
                MajorName = major.Name,
                GradeId = plan.GradeId,
                GradeCode = grade.Code,
                GradeName = grade.Name,
                VersionNo = plan.VersionNo,
                Status = plan.Status
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<SchoolTrainingPlanDto?> GetPlanAsync(Guid schoolId, Guid id)
    {
        var dto = await db.Queryable<SchoolTrainingPlan, SchoolMajor, SchoolGrade>((plan, major, grade) => new object[]
            {
                JoinType.Inner, plan.MajorId == major.Id,
                JoinType.Inner, plan.GradeId == grade.Id
            })
            .Where((plan, major, grade) => plan.Id == id && plan.SchoolId == schoolId)
            .Select((plan, major, grade) => new SchoolTrainingPlanDto
            {
                Id = plan.Id,
                SchoolId = plan.SchoolId,
                MajorId = plan.MajorId,
                MajorName = major.Name,
                GradeId = plan.GradeId,
                GradeName = grade.Name,
                VersionNo = plan.VersionNo,
                RequiredCredits = plan.RequiredCredits,
                PassScore = plan.PassScore,
                Status = plan.Status,
                Revision = plan.Revision,
                PublishedAt = plan.PublishedAt,
                CreatedAt = plan.CreatedAt
            }).FirstAsync();
        if (dto == null) return null;
        dto.Items = await db.Queryable<SchoolTrainingPlanItem, SchoolCourse>((item, course) =>
                new object[] { JoinType.Inner, item.CourseId == course.Id })
            .Where((item, course) => item.PlanId == id && course.SchoolId == schoolId)
            .OrderBy((item, course) => item.LineNo)
            .Select((item, course) => new SchoolTrainingPlanItemDto
            {
                Id = item.Id,
                LineNo = item.LineNo,
                CourseId = item.CourseId,
                CourseCode = course.Code,
                CourseName = course.Name,
                CourseCredits = course.Credits,
                Required = item.Required,
                MinCredits = item.MinCredits
            }).ToListAsync();
        return dto;
    }

    public async Task<Guid> SavePlanAsync(Guid userId, SaveSchoolTrainingPlanInput input)
    {
        if (input.Items.Count is 0 or > 500) throw new UserFriendlyException("培养方案课程不能为空且最多 500 行。");
        if (input.PassScore <= 0 || input.PassScore > 100) throw new UserFriendlyException("课程及格线必须大于 0 且不超过 100 分。");
        if (input.Items.Select(x => x.CourseId).Distinct().Count() != input.Items.Count)
            throw new UserFriendlyException("培养方案课程不能重复。");
        if (!await db.Queryable<SchoolMajor>().AnyAsync(x => x.Id == input.MajorId && x.SchoolId == input.SchoolId && x.Enabled))
            throw new UserFriendlyException("专业不存在或不属于当前学校。");
        if (!await db.Queryable<SchoolGrade>().AnyAsync(x => x.Id == input.GradeId && x.SchoolId == input.SchoolId && x.Enabled))
            throw new UserFriendlyException("年级不存在或不属于当前学校。");

        var courseIds = input.Items.Select(x => x.CourseId).ToList();
        var courses = await db.Queryable<SchoolCourse>()
            .Where(x => x.SchoolId == input.SchoolId && x.Enabled && courseIds.Contains(x.Id))
            .ToListAsync();
        if (courses.Count != courseIds.Count) throw new UserFriendlyException("培养方案包含不存在或已停用课程。");
        var courseMap = courses.ToDictionary(x => x.Id);
        foreach (var item in input.Items)
        {
            if (item.MinCredits <= 0 || item.MinCredits > courseMap[item.CourseId].Credits)
                throw new UserFriendlyException("课程最低学分必须大于 0 且不能超过课程学分。");
        }
        if (input.Items.Where(x => x.Required).Sum(x => x.MinCredits) > input.RequiredCredits)
            throw new UserFriendlyException("毕业总学分不能低于必修课程最低学分合计。");
        if (input.RequiredCredits > input.Items.Sum(x => courseMap[x.CourseId].Credits))
            throw new UserFriendlyException("毕业总学分不能超过培养方案课程可取得学分合计。");

        var now = DateTime.UtcNow;
        var id = input.Id ?? IdGenerator.New();
        await unitOfWork.BeginAsync();
        try
        {
            if (input.Id.HasValue)
            {
                var current = await db.Queryable<SchoolTrainingPlan>()
                    .Where(x => x.Id == id && x.SchoolId == input.SchoolId)
                    .FirstAsync() ?? throw new UserFriendlyException("培养方案不存在。");
                if (current.Status != "DRAFT") throw new UserFriendlyException("已发布培养方案不能修改。");
                if (current.VersionNo != input.VersionNo) throw new UserFriendlyException("培养方案版本号不能修改。");
                var changed = await db.Updateable<SchoolTrainingPlan>()
                    .SetColumns(x => new SchoolTrainingPlan
                    {
                        MajorId = input.MajorId,
                        GradeId = input.GradeId,
                        RequiredCredits = input.RequiredCredits,
                        Revision = x.Revision + 1,
                        UpdatedAt = now,
                        PassScore = input.PassScore,
                    })
                    .Where(x => x.Id == id && x.SchoolId == input.SchoolId && x.Status == "DRAFT" && x.Revision == input.ExpectedRevision)
                    .ExecuteCommandAsync();
                if (changed != 1) throw new UserFriendlyException("培养方案版本已变化，请刷新后重试。");
                await db.Deleteable<SchoolTrainingPlanItem>().Where(x => x.PlanId == id).ExecuteCommandAsync();
            }
            else
            {
                if (await db.Queryable<SchoolTrainingPlan>().AnyAsync(x => x.SchoolId == input.SchoolId && x.MajorId == input.MajorId && x.GradeId == input.GradeId && x.VersionNo == input.VersionNo))
                    throw new UserFriendlyException("当前专业、年级的培养方案版本已存在。");
                await db.Insertable(new SchoolTrainingPlan
                {
                    Id = id,
                    SchoolId = input.SchoolId,
                    MajorId = input.MajorId,
                    GradeId = input.GradeId,
                    VersionNo = input.VersionNo,
                    RequiredCredits = input.RequiredCredits,
                    CreatedBy = userId,
                    CreatedAt = now,
                    PassScore = input.PassScore,
                }).ExecuteCommandAsync();
            }

            await db.Insertable(input.Items.Select((item, index) => new SchoolTrainingPlanItem
            {
                Id = IdGenerator.New(),
                PlanId = id,
                LineNo = index + 1,
                CourseId = item.CourseId,
                Required = item.Required,
                MinCredits = item.MinCredits
            }).ToList()).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task PublishPlanAsync(Guid id, Guid userId, PublishSchoolTrainingPlanInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("发布命令ID不能为空。");
        var plan = await db.Queryable<SchoolTrainingPlan>()
            .Where(x => x.Id == id && x.SchoolId == input.SchoolId)
            .FirstAsync()
            ?? throw new UserFriendlyException("培养方案不存在。");
        if (plan.Status == "PUBLISHED" && plan.PublishCommandId == input.CommandId) return;
        if (plan.Status != "DRAFT") throw new UserFriendlyException("当前培养方案不能发布。");
        if (plan.Revision != input.ExpectedRevision) throw new UserFriendlyException("培养方案版本已变化，请刷新后重试。");
        if (!await db.Queryable<SchoolTrainingPlanItem>().AnyAsync(x => x.PlanId == id))
            throw new UserFriendlyException("培养方案课程不能为空。");

        var now = DateTime.UtcNow;
        var changed = await db.Updateable<SchoolTrainingPlan>()
            .SetColumns(x => new SchoolTrainingPlan
            {
                Status = "PUBLISHED",
                PublishCommandId = input.CommandId,
                PublishedBy = userId,
                PublishedAt = now,
                Revision = x.Revision + 1,
                UpdatedAt = now
            })
            .Where(x => x.Id == id && x.SchoolId == input.SchoolId && x.Status == "DRAFT" && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (changed == 1) return;
        var current = await db.Queryable<SchoolTrainingPlan>()
            .Where(x => x.Id == id && x.SchoolId == input.SchoolId)
            .FirstAsync();
        if (current?.Status == "PUBLISHED" && current.PublishCommandId == input.CommandId) return;
        throw new UserFriendlyException("培养方案状态或版本已变化，请刷新后重试。");
    }

    public async Task<PageResult<SchoolGraduationCheckDto>> GetChecksAsync(SchoolGraduationCheckQuery input)
    {
        var result = input.Result?.Trim().ToUpperInvariant();
        var studentId = input.StudentId.GetValueOrDefault();
        var planId = input.TrainingPlanId.GetValueOrDefault();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<SchoolGraduationCheck, SchoolStudent, SchoolTrainingPlan>((check, student, plan) => new object[]
            {
                JoinType.Inner, check.StudentId == student.Id,
                JoinType.Inner, check.TrainingPlanId == plan.Id
            })
            .Where((check, student, plan) => check.SchoolId == input.SchoolId)
            .WhereIF(input.StudentId.HasValue, (check, student, plan) => check.StudentId == studentId)
            .WhereIF(input.TrainingPlanId.HasValue, (check, student, plan) => check.TrainingPlanId == planId)
            .WhereIF(!string.IsNullOrWhiteSpace(result), (check, student, plan) => check.Result == result)
            .OrderBy((check, student, plan) => check.CheckedAt, OrderByType.Desc)
            .Select((check, student, plan) => new GraduationCheckRow
            {
                Id = check.Id,
                SchoolId = check.SchoolId,
                StudentId = check.StudentId,
                StudentNo = student.StudentNo,
                StudentName = student.Name,
                TrainingPlanId = check.TrainingPlanId,
                TrainingPlanVersion = plan.VersionNo,
                RuleVersion = check.RuleVersion,
                Result = check.Result,
                Issues = check.Issues,
                CheckedAt = check.CheckedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillPlanLabelsAsync(rows);
        return new(rows.Select(ToDto).ToList(), total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<SchoolGraduationCheckDto?> GetCheckAsync(Guid schoolId, Guid id)
    {
        var row = await db.Queryable<SchoolGraduationCheck, SchoolStudent, SchoolTrainingPlan>((check, student, plan) => new object[]
            {
                JoinType.Inner, check.StudentId == student.Id,
                JoinType.Inner, check.TrainingPlanId == plan.Id
            })
            .Where((check, student, plan) => check.Id == id && check.SchoolId == schoolId)
            .Select((check, student, plan) => new GraduationCheckRow
            {
                Id = check.Id,
                SchoolId = check.SchoolId,
                StudentId = check.StudentId,
                StudentNo = student.StudentNo,
                StudentName = student.Name,
                TrainingPlanId = check.TrainingPlanId,
                TrainingPlanVersion = plan.VersionNo,
                RuleVersion = check.RuleVersion,
                Result = check.Result,
                Issues = check.Issues,
                CheckedAt = check.CheckedAt
            }).FirstAsync();
        if (row == null) return null;
        await FillPlanLabelsAsync([row]);
        return ToDto(row);
    }

    public async Task<List<SchoolGraduationCheckDto>> RunChecksAsync(Guid userId, RunSchoolGraduationCheckInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("审查命令ID不能为空。");
        if (input.StudentIds.Count is 0 or > 500) throw new UserFriendlyException("毕业审查学生不能为空且最多 500 人。");
        var studentIds = input.StudentIds.Distinct().ToList();
        if (studentIds.Count != input.StudentIds.Count) throw new UserFriendlyException("毕业审查学生不能重复。");

        var replayRows = await LoadCheckRowsAsync(input.SchoolId, input.CommandId);
        if (replayRows.Count > 0)
        {
            var replayStudentIds = replayRows.Select(x => x.StudentId).OrderBy(x => x).ToList();
            var requestedStudentIds = studentIds.OrderBy(x => x).ToList();
            if (replayRows.All(x => x.TrainingPlanId == input.TrainingPlanId) &&
                replayStudentIds.SequenceEqual(requestedStudentIds))
                return replayRows.Select(ToDto).ToList();
            throw new UserFriendlyException("相同审查命令已用于其他培养方案或学生范围，请更换命令ID后重试。");
        }

        var plan = await db.Queryable<SchoolTrainingPlan>()
            .Where(x => x.Id == input.TrainingPlanId && x.SchoolId == input.SchoolId)
            .FirstAsync() ?? throw new UserFriendlyException("培养方案不存在。");
        if (plan.Status != "PUBLISHED") throw new UserFriendlyException("只能使用已发布培养方案进行毕业审查。");

        var planItems = await db.Queryable<SchoolTrainingPlanItem, SchoolCourse>((item, course) =>
                new object[] { JoinType.Inner, item.CourseId == course.Id })
            .Where((item, course) => item.PlanId == plan.Id && course.SchoolId == input.SchoolId)
            .Select((item, course) => new GraduationPlanItemRow
            {
                CourseId = item.CourseId,
                CourseCode = course.Code,
                CourseName = course.Name,
                CourseCredits = course.Credits,
                Required = item.Required,
                MinCredits = item.MinCredits
            }).ToListAsync();
        if (planItems.Count == 0) throw new UserFriendlyException("培养方案没有课程，不能进行毕业审查。");

        var students = await db.Queryable<SchoolStudent>()
            .Where(x => x.SchoolId == input.SchoolId && studentIds.Contains(x.Id))
            .ToListAsync();
        if (students.Count != studentIds.Count) throw new UserFriendlyException("毕业审查包含不存在或跨学校学生。");

        var gradeRows = await db.Queryable<SchoolCourseGrade, SchoolTeachingClass, SchoolCourseOffering, SchoolCourse>(
                (grade, teachingClass, offering, course) => new object[]
                {
                    JoinType.Inner, grade.TeachingClassId == teachingClass.Id,
                    JoinType.Inner, teachingClass.OfferingId == offering.Id,
                    JoinType.Inner, offering.CourseId == course.Id
                })
            .Where((grade, teachingClass, offering, course) =>
                grade.SchoolId == input.SchoolId && studentIds.Contains(grade.StudentId) && grade.Status == "PUBLISHED")
            .Select((grade, teachingClass, offering, course) => new GraduationGradeRow
            {
                StudentId = grade.StudentId,
                CourseId = course.Id,
                CourseCode = course.Code,
                CourseName = course.Name,
                Credits = course.Credits,
                TotalScore = grade.TotalScore
            }).ToListAsync();

        var now = DateTime.UtcNow;
        var entities = new List<SchoolGraduationCheck>(students.Count);
        var resultDtos = new List<SchoolGraduationCheckDto>(students.Count);
        var planCourseIds = planItems.Select(x => x.CourseId).ToHashSet();
        foreach (var student in students.OrderBy(x => x.StudentNo))
        {
            var issues = new List<SchoolGraduationIssueDto>();
            var manualReview = student.MajorId != plan.MajorId || student.GradeId != plan.GradeId;
            if (manualReview)
            {
                issues.Add(new SchoolGraduationIssueDto
                {
                    Code = "PLAN_SCOPE_MISMATCH",
                    Message = "学生当前专业或年级与培养方案不一致，需要人工复核。"
                });
            }
            if (!string.Equals(student.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
            {
                issues.Add(new SchoolGraduationIssueDto
                {
                    Code = "STUDENT_STATUS",
                    Message = $"学生当前学籍状态为 {student.Status}，不满足毕业审查条件。"
                });
            }

            var studentGrades = gradeRows.Where(x => x.StudentId == student.Id)
                .GroupBy(x => x.CourseId)
                .Select(group => group.OrderByDescending(x => x.TotalScore).First())
                .ToList();
            var passedGrades = studentGrades.Where(x => x.TotalScore >= plan.PassScore).ToList();
            var passedMap = passedGrades.ToDictionary(x => x.CourseId);
            foreach (var item in planItems.Where(x => x.Required))
            {
                if (!passedMap.TryGetValue(item.CourseId, out var grade) || grade.Credits < item.MinCredits)
                {
                    issues.Add(new SchoolGraduationIssueDto
                    {
                        Code = "REQUIRED_COURSE_NOT_PASSED",
                        CourseId = item.CourseId,
                        Message = $"必修课程 {item.CourseCode} {item.CourseName} 尚未通过。"
                    });
                }
            }

            var earnedCredits = passedGrades.Where(x => planCourseIds.Contains(x.CourseId)).Sum(x => x.Credits);
            if (earnedCredits < plan.RequiredCredits)
            {
                issues.Add(new SchoolGraduationIssueDto
                {
                    Code = "INSUFFICIENT_CREDITS",
                    Message = $"已取得 {earnedCredits:0.##} 学分，培养方案要求 {plan.RequiredCredits:0.##} 学分。"
                });
            }

            var result = manualReview ? "MANUAL_REVIEW" : issues.Count == 0 ? "PASS" : "FAIL";
            var checkId = IdGenerator.New();
            var issuesJson = JsonSerializer.Serialize(issues);
            var snapshot = JsonSerializer.Serialize(new
            {
                student = new
                {
                    student.Id,
                    student.StudentNo,
                    student.MajorId,
                    student.GradeId,
                    student.ClassId,
                    student.Status,
                    student.AcademicRevision
                },
                plan = new { plan.Id, plan.VersionNo, plan.MajorId, plan.GradeId, plan.RequiredCredits, plan.PassScore, plan.Revision },
                passScore = plan.PassScore,
                earnedCredits,
                grades = studentGrades.Select(x => new { x.CourseId, x.CourseCode, x.CourseName, x.Credits, x.TotalScore }).ToList()
            });
            entities.Add(new SchoolGraduationCheck
            {
                Id = checkId,
                SchoolId = input.SchoolId,
                StudentId = student.Id,
                TrainingPlanId = plan.Id,
                CommandId = input.CommandId,
                InputSnapshot = snapshot,
                RuleVersion = RuleVersion,
                Result = result,
                Issues = issuesJson,
                CheckedBy = userId,
                CheckedAt = now
            });
            resultDtos.Add(new SchoolGraduationCheckDto
            {
                Id = checkId,
                SchoolId = input.SchoolId,
                StudentId = student.Id,
                StudentNo = student.StudentNo,
                StudentName = student.Name,
                TrainingPlanId = plan.Id,
                TrainingPlanVersion = plan.VersionNo,
                TrainingPlanLabel = string.Empty,
                RuleVersion = RuleVersion,
                Result = result,
                Issues = issues,
                CheckedAt = now
            });
        }

        await unitOfWork.BeginAsync();
        try
        {
            _ = await db.Queryable<SchoolInfo>()
                .Where(x => x.Id == input.SchoolId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("学校不存在。");

            var concurrentReplayRows = await LoadCheckRowsAsync(input.SchoolId, input.CommandId);
            if (concurrentReplayRows.Count > 0)
            {
                var replayStudentIds = concurrentReplayRows.Select(x => x.StudentId).OrderBy(x => x).ToList();
                var requestedStudentIds = studentIds.OrderBy(x => x).ToList();
                if (concurrentReplayRows.All(x => x.TrainingPlanId == input.TrainingPlanId) &&
                    replayStudentIds.SequenceEqual(requestedStudentIds))
                {
                    await unitOfWork.CommitAsync();
                    return concurrentReplayRows.Select(ToDto).ToList();
                }
                throw new UserFriendlyException("相同审查命令已用于其他培养方案或学生范围，请更换命令ID后重试。");
            }

            await db.Insertable(entities).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return resultDtos;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task<List<GraduationCheckRow>> LoadCheckRowsAsync(Guid schoolId, Guid commandId)
    {
        var rows = await db.Queryable<SchoolGraduationCheck, SchoolStudent, SchoolTrainingPlan>((check, student, plan) => new object[]
            {
                JoinType.Inner, check.StudentId == student.Id,
                JoinType.Inner, check.TrainingPlanId == plan.Id
            })
            .Where((check, student, plan) => check.SchoolId == schoolId && check.CommandId == commandId)
            .Select((check, student, plan) => new GraduationCheckRow
            {
                Id = check.Id,
                SchoolId = check.SchoolId,
                StudentId = check.StudentId,
                StudentNo = student.StudentNo,
                StudentName = student.Name,
                TrainingPlanId = check.TrainingPlanId,
                TrainingPlanVersion = plan.VersionNo,
                RuleVersion = check.RuleVersion,
                Result = check.Result,
                Issues = check.Issues,
                CheckedAt = check.CheckedAt
            }).ToListAsync();
        await FillPlanLabelsAsync(rows);
        return rows;
    }

    private async Task FillPlanLabelsAsync(List<GraduationCheckRow> rows)
    {
        var planIds = rows.Select(x => x.TrainingPlanId).Distinct().ToList();
        if (planIds.Count == 0) return;
        var labels = await db.Queryable<SchoolTrainingPlan, SchoolMajor, SchoolGrade>((plan, major, grade) => new object[]
            {
                JoinType.Inner, plan.MajorId == major.Id,
                JoinType.Inner, plan.GradeId == grade.Id
            })
            .Where((plan, major, grade) => planIds.Contains(plan.Id))
            .Select((plan, major, grade) => new { plan.Id, MajorName = major.Name, GradeName = grade.Name })
            .ToListAsync();
        var map = labels.ToDictionary(x => x.Id, x => $"{x.MajorName} / {x.GradeName}");
        foreach (var row in rows)
            if (map.TryGetValue(row.TrainingPlanId, out var label)) row.TrainingPlanLabel = label;
    }
    private static SchoolGraduationCheckDto ToDto(GraduationCheckRow row) => new()
    {
        Id = row.Id,
        SchoolId = row.SchoolId,
        StudentId = row.StudentId,
        StudentNo = row.StudentNo,
        StudentName = row.StudentName,
        TrainingPlanId = row.TrainingPlanId,
        TrainingPlanVersion = row.TrainingPlanVersion,
        RuleVersion = row.RuleVersion,
        Result = row.Result,
        Issues = JsonSerializer.Deserialize<List<SchoolGraduationIssueDto>>(row.Issues) ?? [],
        TrainingPlanLabel = row.TrainingPlanLabel,
        CheckedAt = row.CheckedAt
    };

    private sealed class GraduationCheckRow
    {
        public Guid Id { get; set; }
        public Guid SchoolId { get; set; }
        public Guid StudentId { get; set; }
        public string StudentNo { get; set; } = string.Empty;
        public string StudentName { get; set; } = string.Empty;
        public Guid TrainingPlanId { get; set; }
        public int TrainingPlanVersion { get; set; }
        public string RuleVersion { get; set; } = string.Empty;
        public string Result { get; set; } = string.Empty;
        public string Issues { get; set; } = "[]";
        public string TrainingPlanLabel { get; set; } = string.Empty;
        public DateTime CheckedAt { get; set; }
    }

    private sealed class GraduationPlanItemRow
    {
        public Guid CourseId { get; set; }
        public string CourseCode { get; set; } = string.Empty;
        public string CourseName { get; set; } = string.Empty;
        public decimal CourseCredits { get; set; }
        public bool Required { get; set; }
        public decimal MinCredits { get; set; }
    }

    private sealed class GraduationGradeRow
    {
        public Guid StudentId { get; set; }
        public Guid CourseId { get; set; }
        public string CourseCode { get; set; } = string.Empty;
        public string CourseName { get; set; } = string.Empty;
        public decimal Credits { get; set; }
        public decimal TotalScore { get; set; }
    }
}
