using Hui.Core.Paging;
using Volo.Abp.Application.Services;

namespace Hui.Core.Literature;

public interface ILiteratureService : IApplicationService
{
    // 作品
    Task<Guid> CreateWorkAsync(Guid authorId, CreateWorkInput input);
    Task UpdateWorkAsync(Guid id, Guid authorId, UpdateWorkInput input);
    Task<PageResult<WorkListDto>> GetWorksAsync(WorkQueryInput input);
    Task<PageResult<WorkListDto>> GetMyWorksAsync(Guid authorId, PageRequest input);
    Task<WorkDetailDto> GetWorkDetailAsync(Guid id, Guid? currentUserId);

    // 卷章
    Task<Guid> CreateVolumeAsync(Guid workId, Guid authorId, CreateVolumeInput input);
    Task UpdateVolumeAsync(Guid id, Guid authorId, UpdateVolumeInput input);
    Task<Guid> CreateChapterAsync(Guid workId, Guid authorId, CreateChapterInput input);
    Task SaveChapterDraftAsync(Guid id, Guid authorId, SaveChapterDraftInput input);
    Task<ChapterDraftDto> GetChapterDraftAsync(Guid id, Guid authorId);
    Task PublishChapterAsync(Guid id, Guid authorId, PublishChapterInput input);
    Task<ChapterDetailDto> GetChapterDetailAsync(Guid id, Guid? currentUserId);

    // 书架与进度
    Task AddToBookshelfAsync(Guid workId, Guid userId);
    Task RemoveFromBookshelfAsync(Guid workId, Guid userId);
    Task<List<BookshelfItemDto>> GetMyBookshelfAsync(Guid userId);
    Task SaveProgressAsync(Guid userId, SaveProgressInput input);
    Task<ReadingProgressDto?> GetProgressAsync(Guid workId, Guid userId);

    // 评论与互动
    Task<Guid> CreateCommentAsync(Guid userId, CreateLiteratureCommentInput input);
    Task<PageResult<LiteratureCommentDto>> GetCommentsAsync(LiteratureCommentQueryInput input, Guid? currentUserId);
    Task LikeCommentAsync(Guid commentId, Guid userId);
    Task UnlikeCommentAsync(Guid commentId, Guid userId);
    Task DeleteMyCommentAsync(Guid commentId, Guid userId);
}
