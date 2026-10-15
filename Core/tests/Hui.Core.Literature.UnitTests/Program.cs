using System.Reflection;
using Hui.Core.Literature;
using Hui.Core.Literature.Admin;
using Hui.Core.Search;

Console.WriteLine("=================================================================");
Console.WriteLine("  Hui.Core Literature Status & Security Boundary Unit Tests      ");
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

// 1. 状态有效性
Check(LiteratureStatuses.IsValid(LiteratureStatuses.Draft), "Draft (0) is valid status");
Check(LiteratureStatuses.IsValid(LiteratureStatuses.Published), "Published (1) is valid status");
Check(LiteratureStatuses.IsValid(LiteratureStatuses.Hidden), "Hidden (2) is valid status");
Check(!LiteratureStatuses.IsValid(-1), "-1 is invalid status");
Check(!LiteratureStatuses.IsValid(99), "99 is invalid status");
Check(LiteratureCommentStatuses.Visible == 1 && LiteratureCommentStatuses.Hidden == 2, "Comment status: 1 visible, 2 hidden");
Check(SearchContentTypes.IsValid(SearchContentTypes.Literature) && !SearchContentTypes.IsRecommendIndexed(SearchContentTypes.Literature), "literature is searchable and stays out of the recommend feed");
Check(!LiteratureCommentStatuses.IsValid(0) && !LiteratureCommentStatuses.IsValid(99), "Comment status rejects 0 and values outside 1..2");

// 1.1 管理端状态流转守卫
Check(LiteratureStatuses.CanAdminTransition(LiteratureStatuses.Published, LiteratureStatuses.Hidden), "Governance transition: Published -> Hidden is allowed");
Check(LiteratureStatuses.CanAdminTransition(LiteratureStatuses.Hidden, LiteratureStatuses.Published), "Governance transition: Hidden -> Published is allowed");
Check(!LiteratureStatuses.CanAdminTransition(LiteratureStatuses.Draft, LiteratureStatuses.Published), "Governance transition: Draft -> Published is NOT allowed by admin");
Check(!LiteratureStatuses.CanAdminTransition(LiteratureStatuses.Draft, LiteratureStatuses.Hidden), "Governance transition: Draft -> Hidden is NOT allowed by admin");
Check(!LiteratureStatuses.CanAdminTransition(LiteratureStatuses.Published, LiteratureStatuses.Published), "Governance transition: Published -> Published is redundant");

// 2. 数据契约与 DTO 边界验证
var chapterSummaryProps = typeof(ChapterSummaryDto).GetProperties(BindingFlags.Public | BindingFlags.Instance);
var hasContentInSummary = chapterSummaryProps.Any(p => p.Name.Equals("Content", StringComparison.OrdinalIgnoreCase));
Check(!hasContentInSummary, "Performance & Security: ChapterSummaryDto does NOT include heavy Content text");

var chapterDetailProps = typeof(ChapterDetailDto).GetProperties(BindingFlags.Public | BindingFlags.Instance);
var hasContentInDetail = chapterDetailProps.Any(p => p.Name.Equals("Content", StringComparison.OrdinalIgnoreCase));
Check(hasContentInDetail, "Reader Capability: ChapterDetailDto includes Content");

var hasPrevNext = chapterDetailProps.Any(p => p.Name.Equals("PrevChapterId", StringComparison.OrdinalIgnoreCase))
               && chapterDetailProps.Any(p => p.Name.Equals("NextChapterId", StringComparison.OrdinalIgnoreCase));
Check(hasPrevNext, "Reader Navigation: ChapterDetailDto includes PrevChapterId and NextChapterId");

// 3. 管理端治理契约验证
var adminAuditProps = typeof(ChangeWorkStatusInput).GetProperties(BindingFlags.Public | BindingFlags.Instance);
var hasReasonInAudit = adminAuditProps.Any(p => p.Name.Equals("Reason", StringComparison.OrdinalIgnoreCase));
Check(hasReasonInAudit, "Governance Audit: ChangeWorkStatusInput requires Reason");

var adminChapterProps = typeof(LiteratureAdminChapterDto).GetProperties(BindingFlags.Public | BindingFlags.Instance);
var adminChapterNames = adminChapterProps.Select(p => p.Name).ToHashSet(StringComparer.OrdinalIgnoreCase);
Check(adminChapterNames.Contains("Title") && adminChapterNames.Contains("Status"), "Governance catalog: chapter list exposes title and status");
Check(!adminChapterNames.Any(name => name.Contains("Content", StringComparison.OrdinalIgnoreCase)), "Governance boundary: admin chapter list does not expose draft or published body");

// 4. LIT-04 统计与评论互动契约验证
var workDetailProps = typeof(WorkDetailDto).GetProperties(BindingFlags.Public | BindingFlags.Instance);
var workDetailPropNames = workDetailProps.Select(p => p.Name).ToHashSet(StringComparer.OrdinalIgnoreCase);
Check(workDetailPropNames.Contains("FavoriteCount"), "WorkDetailDto exposes FavoriteCount for bookshelf stats");
Check(workDetailPropNames.Contains("CommentCount"), "WorkDetailDto exposes CommentCount for reader interaction stats");

var commentProps = typeof(LiteratureCommentDto).GetProperties(BindingFlags.Public | BindingFlags.Instance);
var commentPropNames = commentProps.Select(p => p.Name).ToHashSet(StringComparer.OrdinalIgnoreCase);
Check(commentPropNames.Contains("Content"), "LiteratureCommentDto exposes Content");
Check(commentPropNames.Contains("LikeCount"), "LiteratureCommentDto exposes LikeCount");
Check(commentPropNames.Contains("ReplyCount"), "LiteratureCommentDto exposes ReplyCount");
Check(commentPropNames.Contains("IsLiked"), "LiteratureCommentDto exposes IsLiked state");
Check(commentPropNames.Contains("ParentId") && commentPropNames.Contains("RootId"), "LiteratureCommentDto supports nested reply tree");

var draftProps = typeof(ChapterDraftDto).GetProperties(BindingFlags.Public | BindingFlags.Instance)
    .Select(p => p.Name).ToHashSet(StringComparer.Ordinal);
Check(draftProps.SetEquals(["Title", "SortOrder", "DraftContent", "Revision"]),
    "Author draft read: ChapterDraftDto exposes only title, sortOrder, draftContent, revision");
var draftMethod = typeof(ILiteratureService).GetMethod(nameof(ILiteratureService.GetChapterDraftAsync));
Check(draftMethod?.ReturnType == typeof(Task<ChapterDraftDto>),
    "Author draft read: GetChapterDraftAsync returns ChapterDraftDto");

var adminCommentProps = typeof(LiteratureAdminCommentDto).GetProperties(BindingFlags.Public | BindingFlags.Instance);
var adminCommentPropNames = adminCommentProps.Select(p => p.Name).ToHashSet(StringComparer.OrdinalIgnoreCase);
Check(adminCommentPropNames.Contains("UserAccount") && adminCommentPropNames.Contains("UserName"), "LiteratureAdminCommentDto exposes accountability user names");

if (args.Contains("--database"))
    await ChapterVisibilityChecks.RunAsync(Check);

Console.WriteLine();
Console.ForegroundColor = ConsoleColor.Cyan;
Console.WriteLine($"All {checks} checks passed successfully!");
Console.ResetColor();
