using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;
using Volo.Abp.Application.Services;

namespace Hui.Core.Literature.Admin;

public sealed class LiteratureAdminWorkQuery : PageRequest
{
    public string? Keyword { get; set; }
    public string? CategoryName { get; set; }
    public short? Status { get; set; }
    public Guid? AuthorId { get; set; }
}

public sealed class LiteratureAdminWorkDto
{
    public Guid Id { get; set; }
    public Guid AuthorId { get; set; }
    public string AuthorAccount { get; set; } = string.Empty;
    public string AuthorName { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public Guid? CoverFileId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public short Status { get; set; }
    public int TotalWords { get; set; }
    public int ChapterCount { get; set; }
    public int ViewCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class LiteratureAdminChapterDto
{
    public Guid Id { get; set; }
    public Guid WorkId { get; set; }
    public Guid VolumeId { get; set; }
    public string VolumeTitle { get; set; } = string.Empty;
    public int VolumeSort { get; set; }
    public string Title { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public int WordCount { get; set; }
    public short Status { get; set; }
    public DateTime? PublishedAt { get; set; }
}

public sealed class ChangeWorkStatusInput
{
    public short Status { get; set; }

    [Required, MinLength(2), MaxLength(500)]
    public string Reason { get; set; } = string.Empty;
}

public sealed class ChangeChapterStatusInput
{
    public short Status { get; set; }

    [Required, MinLength(2), MaxLength(500)]
    public string Reason { get; set; } = string.Empty;
}

public sealed class LiteratureAdminCommentQuery : PageRequest
{
    public Guid? WorkId { get; set; }
    public Guid? ChapterId { get; set; }
    public Guid? UserId { get; set; }
    public short? Status { get; set; }
    public string? Keyword { get; set; }
}

public sealed class LiteratureAdminCommentDto
{
    public Guid Id { get; set; }
    public Guid WorkId { get; set; }
    public string WorkTitle { get; set; } = string.Empty;
    public Guid? ChapterId { get; set; }
    public string? ChapterTitle { get; set; }
    public Guid UserId { get; set; }
    public string UserAccount { get; set; } = string.Empty;
    public string UserName { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public int LikeCount { get; set; }
    public int ReplyCount { get; set; }
    public bool IsTop { get; set; }
    public short Status { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ChangeCommentStatusInput
{
    public short Status { get; set; }
}

public interface ILiteratureAdminService : IApplicationService
{
    Task<PageResult<LiteratureAdminWorkDto>> GetWorksAsync(LiteratureAdminWorkQuery input);
    Task<List<LiteratureAdminChapterDto>> GetChaptersAsync(Guid workId);
    Task ChangeWorkStatusAsync(Guid id, Guid operatorUserId, ChangeWorkStatusInput input);
    Task ChangeChapterStatusAsync(Guid id, Guid operatorUserId, ChangeChapterStatusInput input);
    Task<PageResult<LiteratureAdminCommentDto>> GetCommentsAsync(LiteratureAdminCommentQuery input);
    Task ChangeCommentStatusAsync(Guid id, ChangeCommentStatusInput input);
}
