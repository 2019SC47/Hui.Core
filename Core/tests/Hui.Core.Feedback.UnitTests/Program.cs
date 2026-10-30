using System.Reflection;
using Hui.Core.Feedback;
using Hui.Core.Feedback.Admin;

Console.WriteLine("=================================================================");
Console.WriteLine("  Hui.Core Feedback State Machine & Security Boundary Unit Tests ");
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

// 1. 状态机流转有效性
Check(FeedbackStatuses.CanTransition("pending", "confirmed"), "pending -> confirmed allowed");
Check(FeedbackStatuses.CanTransition("pending", "in_progress"), "pending -> in_progress allowed");
Check(FeedbackStatuses.CanTransition("pending", "rejected"), "pending -> rejected allowed");
Check(!FeedbackStatuses.CanTransition("pending", "resolved"), "pending -> resolved forbidden");
Check(!FeedbackStatuses.CanTransition("pending", "closed"), "pending -> closed forbidden");

Check(FeedbackStatuses.CanTransition("confirmed", "in_progress"), "confirmed -> in_progress allowed");
Check(FeedbackStatuses.CanTransition("confirmed", "resolved"), "confirmed -> resolved allowed");
Check(FeedbackStatuses.CanTransition("confirmed", "rejected"), "confirmed -> rejected allowed");

Check(FeedbackStatuses.CanTransition("in_progress", "resolved"), "in_progress -> resolved allowed");
Check(FeedbackStatuses.CanTransition("in_progress", "closed"), "in_progress -> closed allowed");
Check(FeedbackStatuses.CanTransition("in_progress", "rejected"), "in_progress -> rejected allowed");

Check(FeedbackStatuses.CanTransition("resolved", "closed"), "resolved -> closed allowed");
Check(FeedbackStatuses.CanTransition("resolved", "in_progress"), "resolved -> in_progress (re-verify) allowed");

Check(!FeedbackStatuses.CanTransition("closed", "pending"), "closed -> pending forbidden");
Check(!FeedbackStatuses.CanTransition("closed", "in_progress"), "closed -> in_progress forbidden");
Check(FeedbackStatuses.IsTerminal("closed"), "closed is terminal status");

// 2. 产品与类型白名单
Check(FeedbackProducts.IsValid("web"), "web is valid product");
Check(FeedbackProducts.IsValid("adminweb"), "adminweb is valid product");
Check(FeedbackProducts.IsValid("app"), "app is valid product");
Check(FeedbackProducts.IsValid("game"), "game is valid product");
Check(FeedbackProducts.IsValid("core_api"), "core_api is valid product");
Check(!FeedbackProducts.IsValid("invalid_prod"), "invalid product rejected");
Check(!FeedbackProducts.IsValid(null), "null product rejected");

Check(FeedbackTypes.IsValid("bug"), "bug is valid type");
Check(FeedbackTypes.IsValid("feature"), "feature is valid type");
Check(FeedbackTypes.IsValid("experience"), "experience is valid type");
Check(!FeedbackTypes.IsValid("random"), "random type rejected");

// 3. 安全边界：用户端 DTO 绝对不能泄漏内部备注
var userEventProps = typeof(FeedbackEventDto).GetProperties(BindingFlags.Public | BindingFlags.Instance);
var hasInternalNoteInUserEvent = userEventProps.Any(p => p.Name.Equals("InternalNote", StringComparison.OrdinalIgnoreCase));
Check(!hasInternalNoteInUserEvent, "Security Boundary: FeedbackEventDto does NOT have InternalNote");

var userDetailProps = typeof(FeedbackDetailDto).GetProperties(BindingFlags.Public | BindingFlags.Instance);
var hasInternalNoteInUserDetail = userDetailProps.Any(p => p.Name.Equals("InternalNote", StringComparison.OrdinalIgnoreCase));
Check(!hasInternalNoteInUserDetail, "Security Boundary: FeedbackDetailDto does NOT have InternalNote");

// 4. 管理端 DTO 必须支持内部备注
var adminEventProps = typeof(FeedbackAdminEventDto).GetProperties(BindingFlags.Public | BindingFlags.Instance);
var hasInternalNoteInAdminEvent = adminEventProps.Any(p => p.Name.Equals("InternalNote", StringComparison.OrdinalIgnoreCase));
Check(hasInternalNoteInAdminEvent, "Admin Governance: FeedbackAdminEventDto has InternalNote");

// 5. 附件 DTO 必须包含安全下载 URL 与元数据契约
var userAttachmentProps = typeof(FeedbackAttachmentDto).GetProperties(BindingFlags.Public | BindingFlags.Instance);
Check(userAttachmentProps.Any(p => p.Name == "DownloadUrl"), "FeedbackAttachmentDto contains DownloadUrl");
Check(userAttachmentProps.Any(p => p.Name == "FileName"), "FeedbackAttachmentDto contains FileName");
Check(userAttachmentProps.Any(p => p.Name == "FileSize"), "FeedbackAttachmentDto contains FileSize");

var adminAttachmentProps = typeof(FeedbackAdminAttachmentDto).GetProperties(BindingFlags.Public | BindingFlags.Instance);
Check(adminAttachmentProps.Any(p => p.Name == "DownloadUrl"), "FeedbackAdminAttachmentDto contains DownloadUrl");
Check(adminAttachmentProps.Any(p => p.Name == "FileName"), "FeedbackAdminAttachmentDto contains FileName");
Check(adminAttachmentProps.Any(p => p.Name == "FileSize"), "FeedbackAdminAttachmentDto contains FileSize");

if (args.Contains("--database"))
    await FeedbackBoardDatabaseChecks.RunAsync(Check);

Console.WriteLine();
Console.ForegroundColor = ConsoleColor.Cyan;
Console.WriteLine($"All {checks} checks passed successfully!");
Console.ResetColor();
