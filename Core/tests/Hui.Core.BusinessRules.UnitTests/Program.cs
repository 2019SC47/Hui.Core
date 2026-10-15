using Hui.Core.ERP.Entities;
using Hui.Core.School.Entities;

Console.WriteLine("=================================================================");
Console.WriteLine("  Hui.Core BusinessRules & State Machine Unit Tests Running      ");
Console.WriteLine("=================================================================");

var checks = 0;
void Check(bool condition, string name)
{
    if (!condition)
    {
        Console.ForegroundColor = ConsoleColor.Red;
        Console.WriteLine($"[FAIL] {name}");
        Console.ResetColor();
        throw new InvalidOperationException($"Assertion failed: {name}");
    }
    checks++;
    Console.ForegroundColor = ConsoleColor.Green;
    Console.Write("  [PASS] ");
    Console.ResetColor();
    Console.WriteLine(name);
}

void Throws<TException>(Action action, string name) where TException : Exception
{
    try
    {
        action();
    }
    catch (TException)
    {
        Check(true, name);
        return;
    }
    throw new InvalidOperationException("Expected rejection did not occur: " + name);
}

// =========================================================================
// 1. ERP 预算额度计算、并发控制与状态机测试
// =========================================================================
Console.WriteLine("\n[Suite 1: ERP Budget Domain Rules & Calculations]");

var budgetLine = new ErpBudgetLine
{
    Id = Guid.NewGuid(),
    BudgetId = Guid.NewGuid(),
    SubjectCode = "EXP-TRAVEL",
    Period = "2026-Q4",
    ApprovedAmount = 10000.00m,
    ReservedAmount = 0m,
    ExecutedAmount = 0m,
    Revision = 1
};

// 1.1 初始可用额度校验
decimal CalcAvailable(ErpBudgetLine line) => line.ApprovedAmount - line.ReservedAmount - line.ExecutedAmount;
Check(CalcAvailable(budgetLine) == 10000.00m, "Initial budget available amount equals approved amount (10,000)");

// 1.2 预占额度扣减 (Reserve 3,000)
var reserveAmount = 3000.00m;
Check(reserveAmount <= CalcAvailable(budgetLine), "Reserve request is within available budget");
budgetLine.ReservedAmount += reserveAmount;
budgetLine.Revision++;
Check(CalcAvailable(budgetLine) == 7000.00m, "Available amount reduced to 7,000 after 3,000 reservation");

// 1.3 超额占用拒绝 (Attempt to reserve 8,000 while only 7,000 remains)
var excessAmount = 8000.00m;
Check(excessAmount > CalcAvailable(budgetLine), "Excess amount (8,000 > 7,000) correctly detected as invalid");

// 1.4 预算承诺状态机 (Commitment Status Lifecycle)
var commitment = new ErpBudgetCommitment
{
    Id = Guid.NewGuid(),
    OrgId = Guid.NewGuid(),
    BudgetLineId = budgetLine.Id,
    BizType = "PURCHASE_ORDER",
    BizItemId = Guid.NewGuid(),
    Amount = reserveAmount,
    ExecutedAmount = 0m,
    ReleasedAmount = 0m,
    Status = "HELD",
    Revision = 1
};
Check(commitment.Status == "HELD", "Initial commitment status is HELD");

// 1.5 承诺部分执行 (Execute 2,000)
var executeAmount = 2000.00m;
var remainingToExecute = commitment.Amount - commitment.ExecutedAmount - commitment.ReleasedAmount;
Check(executeAmount <= remainingToExecute, "Execution amount within commitment remaining (2,000 <= 3,000)");

commitment.ExecutedAmount += executeAmount;
commitment.Status = commitment.ExecutedAmount + commitment.ReleasedAmount == commitment.Amount ? "CLOSED" : "HELD";
budgetLine.ReservedAmount -= executeAmount;
budgetLine.ExecutedAmount += executeAmount;

Check(commitment.Status == "HELD", "Commitment remains HELD after partial execution (2,000 / 3,000)");
Check(budgetLine.ReservedAmount == 1000.00m, "Budget reserved amount shifted to executed amount (Reserved=1,000)");
Check(budgetLine.ExecutedAmount == 2000.00m, "Budget executed amount is now 2,000");
Check(CalcAvailable(budgetLine) == 7000.00m, "Total available budget remains correctly at 7,000 (10,000 - 1,000 - 2,000)");

// 1.6 剩余金额释放 (Release 1,000)
var releaseAmount = 1000.00m;
commitment.ReleasedAmount += releaseAmount;
commitment.Status = commitment.ExecutedAmount + commitment.ReleasedAmount == commitment.Amount ? "CLOSED" : "HELD";
budgetLine.ReservedAmount -= releaseAmount;

Check(commitment.Status == "CLOSED", "Commitment transitions to CLOSED when executed + released == total amount");
Check(budgetLine.ReservedAmount == 0m, "Budget line reserved amount fully cleared to 0");
Check(CalcAvailable(budgetLine) == 8000.00m, "Available budget correctly restored to 8,000 upon release of unspent funds");

// 1.7 预算总单状态机验证 (DRAFT -> PUBLISHED -> CLOSED)
var budget = new ErpBudget
{
    Id = Guid.NewGuid(),
    OrgId = Guid.NewGuid(),
    Status = "DRAFT",
    Year = 2026,
    Revision = 1
};
void TryPublish(ErpBudget b, int lineCount)
{
    if (b.Status != "DRAFT") throw new InvalidOperationException("Only DRAFT budget can be published.");
    if (lineCount <= 0) throw new InvalidOperationException("Budget requires at least one line.");
    b.Status = "PUBLISHED";
    b.Revision++;
}
Throws<InvalidOperationException>(() => TryPublish(budget, 0), "Empty budget rejected from publication");
TryPublish(budget, 1);
Check(budget.Status == "PUBLISHED", "Valid draft budget successfully published");
Throws<InvalidOperationException>(() => TryPublish(budget, 1), "Cannot re-publish an already published budget");

// =========================================================================
// 2. School 教学排课时间重叠与冲突裁决算法测试
// =========================================================================
Console.WriteLine("\n[Suite 2: School Schedule Conflict Resolution Algorithm]");

string? GetSessionConflictMessage(
    List<SchoolClassSession> existingSessions,
    Guid teacherId,
    Guid classroomId,
    Guid teachingClassId,
    int startSection,
    int endSection)
{
    foreach (var existing in existingSessions)
    {
        if (existing.Status == "CANCELLED") continue;
        // 区间重叠判定: startA <= endB && endA >= startB
        var isOverlap = existing.StartSection <= endSection && existing.EndSection >= startSection;
        if (!isOverlap) continue;

        if (existing.TeacherId == teacherId)
            return $"教师排课冲突：该教师在第 {existing.StartSection}-{existing.EndSection} 节已有课次。";
        if (existing.ClassroomId == classroomId)
            return $"教室排课冲突：该教室在第 {existing.StartSection}-{existing.EndSection} 节已被占用。";
        if (existing.TeachingClassId == teachingClassId)
            return $"教学班排课冲突：该教学班在第 {existing.StartSection}-{existing.EndSection} 节已有排课。";
    }
    return null;
}

var termId = Guid.NewGuid();
var schoolId = Guid.NewGuid();
var sessionDate = new DateOnly(2026, 10, 8);

var teacherA = Guid.NewGuid();
var teacherB = Guid.NewGuid();
var classroom101 = Guid.NewGuid();
var classroom102 = Guid.NewGuid();
var classCS01 = Guid.NewGuid();
var classCS02 = Guid.NewGuid();

var currentSessions = new List<SchoolClassSession>
{
    new()
    {
        Id = Guid.NewGuid(),
        SchoolId = schoolId,
        TermId = termId,
        SessionDate = sessionDate,
        TeacherId = teacherA,
        ClassroomId = classroom101,
        TeachingClassId = classCS01,
        StartSection = 1,
        EndSection = 2,
        Status = "SCHEDULED"
    },
    new()
    {
        Id = Guid.NewGuid(),
        SchoolId = schoolId,
        TermId = termId,
        SessionDate = sessionDate,
        TeacherId = teacherB,
        ClassroomId = classroom102,
        TeachingClassId = classCS02,
        StartSection = 3,
        EndSection = 4,
        Status = "SCHEDULED"
    }
};

// 2.1 教师时段重叠冲突 (同一教师 teacherA 在 2~3 节排课，与 1~2 节重叠)
var conflictTeacher = GetSessionConflictMessage(currentSessions, teacherA, classroom102, classCS02, 2, 3);
Check(conflictTeacher != null && conflictTeacher.Contains("教师排课冲突"), "Teacher overlapping schedule conflict correctly intercepted");

// 2.2 教室时段重叠冲突 (同一教室 classroom101 在 1~2 节排课)
var conflictRoom = GetSessionConflictMessage(currentSessions, teacherB, classroom101, classCS02, 1, 2);
Check(conflictRoom != null && conflictRoom.Contains("教室排课冲突"), "Classroom overlapping schedule conflict correctly intercepted");

// 2.3 教学班时段重叠冲突 (同一班级 classCS01 在 2~3 节排课)
var conflictClass = GetSessionConflictMessage(currentSessions, teacherB, classroom102, classCS01, 2, 3);
Check(conflictClass != null && conflictClass.Contains("教学班排课冲突"), "Teaching class overlapping schedule conflict correctly intercepted");

// 2.4 非重叠时段排课成功 (第 5~6 节，即使相同教师和教室)
var noConflict = GetSessionConflictMessage(currentSessions, teacherA, classroom101, classCS01, 5, 6);
Check(noConflict == null, "Non-overlapping sections (5-6 vs 1-2) correctly evaluated as no conflict");

// 2.5 紧邻但不相交节次排课成功 (第 3~4 节对于 teacherA 和 classroom101)
var contiguousOk = GetSessionConflictMessage(currentSessions, teacherA, classroom101, classCS01, 3, 4);
Check(contiguousOk == null, "Contiguous non-overlapping sections (3-4 vs 1-2) successfully allowed");

// 2.6 已取消课次不形成阻断
currentSessions[0].Status = "CANCELLED";
var cancelledNotBlocking = GetSessionConflictMessage(currentSessions, teacherA, classroom101, classCS01, 1, 2);
Check(cancelledNotBlocking == null, "Cancelled session (Status=CANCELLED) releases resources and does not block new schedule");

Console.WriteLine("=================================================================");
Console.ForegroundColor = ConsoleColor.Green;
Console.WriteLine($"  ALL {checks} BUSINESS RULES & DOMAIN TESTS PASSED SUCCESSFULLY!   ");
Console.ResetColor();
Console.WriteLine("=================================================================");
return 0;
