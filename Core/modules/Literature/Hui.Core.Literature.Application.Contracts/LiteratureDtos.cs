using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.Literature;

public sealed class CreateWorkInput
{
    [Required, MinLength(1), MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string? Summary { get; set; }

    public Guid? CoverFileId { get; set; }

    [MaxLength(64)]
    public string CategoryName { get; set; } = "default";
}

public sealed class UpdateWorkInput
{
    [Required, MinLength(1), MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string? Summary { get; set; }

    public Guid? CoverFileId { get; set; }

    [MaxLength(64)]
    public string CategoryName { get; set; } = "default";
}

public sealed class WorkQueryInput : PageRequest
{
    public string? Keyword { get; set; }
    public string? CategoryName { get; set; }
    public short? Status { get; set; }
    public string? Sort { get; set; } // latest, hot, words
}

public sealed class WorkListDto
{
    public Guid Id { get; set; }
    public Guid AuthorId { get; set; }
    public string AuthorName { get; set; } = string.Empty;
    public string? AuthorAvatar { get; set; }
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

public sealed class ChapterSummaryDto
{
    public Guid Id { get; set; }
    public Guid WorkId { get; set; }
    public Guid VolumeId { get; set; }
    public string Title { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public int WordCount { get; set; }
    public short Status { get; set; }
    public DateTime? PublishedAt { get; set; }
}

public sealed class VolumeDto
{
    public Guid Id { get; set; }
    public Guid WorkId { get; set; }
    public string Title { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public List<ChapterSummaryDto> Chapters { get; set; } = [];
}

public sealed class WorkDetailDto
{
    public Guid Id { get; set; }
    public Guid AuthorId { get; set; }
    public string AuthorName { get; set; } = string.Empty;
    public string? AuthorAvatar { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public Guid? CoverFileId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public short Status { get; set; }
    public int TotalWords { get; set; }
    public int ChapterCount { get; set; }
    public int ViewCount { get; set; }
    public int FavoriteCount { get; set; }
    public int CommentCount { get; set; }
    public int Revision { get; set; }
    public bool InBookshelf { get; set; }
    public Guid? ReadingChapterId { get; set; }
    public int? ReadingPosition { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public List<VolumeDto> Volumes { get; set; } = [];
}

public sealed class CreateVolumeInput
{
    [Required, MinLength(1), MaxLength(100)]
    public string Title { get; set; } = string.Empty;

    public int SortOrder { get; set; }
}

public sealed class UpdateVolumeInput
{
    [Required, MinLength(1), MaxLength(100)]
    public string Title { get; set; } = string.Empty;

    public int SortOrder { get; set; }
}

public sealed class CreateChapterInput
{
    [Required]
    public Guid VolumeId { get; set; }

    [Required, MinLength(1), MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    public int SortOrder { get; set; }

    public string Content { get; set; } = string.Empty;
}

public sealed class SaveChapterDraftInput
{
    [Required, MinLength(1), MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    public int SortOrder { get; set; }

    public string Content { get; set; } = string.Empty;

    [Range(1, int.MaxValue)]
    public int ExpectedRevision { get; set; }
}

public sealed class PublishChapterInput
{
    [Range(1, int.MaxValue)]
    public int ExpectedRevision { get; set; }
}

public sealed class ChapterDraftDto
{
    public string Title { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public string DraftContent { get; set; } = string.Empty;
    public int Revision { get; set; }
}

public sealed class ChapterDetailDto
{
    public Guid Id { get; set; }
    public Guid WorkId { get; set; }
    public string WorkTitle { get; set; } = string.Empty;
    public Guid VolumeId { get; set; }
    public string VolumeTitle { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public int WordCount { get; set; }
    public short Status { get; set; }
    public string Content { get; set; } = string.Empty;
    public DateTime? PublishedAt { get; set; }
    public int Revision { get; set; }
    public Guid? PrevChapterId { get; set; }
    public Guid? NextChapterId { get; set; }
}

public sealed class SaveProgressInput
{
    [Required]
    public Guid WorkId { get; set; }

    [Required]
    public Guid ChapterId { get; set; }

    public int Position { get; set; }
}

public sealed class ReadingProgressDto
{
    public Guid WorkId { get; set; }
    public Guid ChapterId { get; set; }
    public string ChapterTitle { get; set; } = string.Empty;
    public int Position { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public sealed class BookshelfItemDto
{
    public Guid Id { get; set; }
    public Guid WorkId { get; set; }
    public string WorkTitle { get; set; } = string.Empty;
    public Guid? CoverFileId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public string AuthorName { get; set; } = string.Empty;
    public string? LatestChapterTitle { get; set; }
    public string? ReadingChapterTitle { get; set; }
    public int? ReadingPosition { get; set; }
    public DateTime JoinedAt { get; set; }
}

public sealed class LiteratureCommentDto
{
    public Guid Id { get; set; }
    public Guid WorkId { get; set; }
    public Guid? ChapterId { get; set; }
    public string? ChapterTitle { get; set; }
    public Guid UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public string? UserAvatar { get; set; }
    public Guid? ParentId { get; set; }
    public Guid? RootId { get; set; }
    public string Content { get; set; } = string.Empty;
    public int LikeCount { get; set; }
    public int ReplyCount { get; set; }
    public bool IsLiked { get; set; }
    public bool IsTop { get; set; }
    public short Status { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class CreateLiteratureCommentInput
{
    [Required]
    public Guid WorkId { get; set; }

    public Guid? ChapterId { get; set; }

    public Guid? ParentId { get; set; }

    [Required, MinLength(1), MaxLength(1000)]
    public string Content { get; set; } = string.Empty;
}

public sealed class LiteratureCommentQueryInput : PageRequest
{
    [Required]
    public Guid WorkId { get; set; }

    public Guid? ChapterId { get; set; }

    public Guid? RootId { get; set; }

    public string? Sort { get; set; } // latest, hot
}
