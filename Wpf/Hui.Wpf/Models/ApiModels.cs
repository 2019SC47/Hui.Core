namespace Hui.Wpf;

public sealed class PagedResult<T>
{
    public List<T> Items { get; set; } = [];
    public int TotalCount { get; set; }
}

// 与 Core SocialDtos / NotificationDtos / AuthMeDto 对齐，仅保留桌面端展示所需字段。

public class SocialUserDto
{
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Nickname { get; set; }
    public string? Avatar { get; set; }
}

public sealed class FriendDto : SocialUserDto
{
    public string? Remark { get; set; }
    public Guid? GroupId { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class FriendRequestDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Nickname { get; set; }
    public string? Avatar { get; set; }
    public string? Message { get; set; }
    public short Status { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ContactGroupDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
    public int FriendCount { get; set; }
}

public sealed class NotificationDto
{
    public Guid Id { get; set; }
    public string Type { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Content { get; set; }
    public string? ActorNickname { get; set; }
    public string? BizType { get; set; }
    public Guid? BizId { get; set; }
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class AuthMeDto
{
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Nickname { get; set; }
}

public sealed class BlogTagDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
}

public class BlogPostDto
{
    public Guid Id { get; set; }
    public Guid AuthorId { get; set; }
    public string? AuthorName { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public short Status { get; set; }
    public DateTime? PublishedAt { get; set; }
    public int ViewCount { get; set; }
    public int CommentCount { get; set; }
    public int LikeCount { get; set; }
    public int FavoriteCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class BlogPostDetailDto : BlogPostDto
{
    public string Content { get; set; } = string.Empty;
    public bool Liked { get; set; }
    public bool Favorited { get; set; }
}

public sealed class BlogCommentDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string? AuthorName { get; set; }
    public Guid? ParentId { get; set; }
    public Guid? ReplyUserId { get; set; }
    public string Content { get; set; } = string.Empty;
    public int ReplyCount { get; set; }
    public int LikeCount { get; set; }
    public bool Liked { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ToggleBlogResultDto
{
    public bool Active { get; set; }
    public int Count { get; set; }
}

public sealed class DiskEntryDto
{
    public Guid Id { get; set; }
    public Guid? ParentId { get; set; }
    public string EntryType { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? ContentType { get; set; }
    public long? FileSize { get; set; }
    public DateTime? DeletedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class DiskUsageDto
{
    public long FileCount { get; set; }
    public long TotalBytes { get; set; }
    public long QuotaBytes { get; set; }
    public long RemainingBytes { get; set; }
}

public sealed class DiskShareDto
{
    public Guid Id { get; set; }
    public Guid EntryId { get; set; }
    public string EntryName { get; set; } = string.Empty;
    public string EntryType { get; set; } = string.Empty;
    public long AccessCount { get; set; }
    public string Token { get; set; } = string.Empty;
    public string ShareUrl { get; set; } = string.Empty;
    public DateTime? ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ForumBoardDto
{
    public Guid Id { get; set; }
    public Guid? ParentId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Icon { get; set; }
    public int Sort { get; set; }
}

public sealed class ForumBoardTreeDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public List<ForumBoardTreeDto> Children { get; set; } = [];
}

public class ForumTopicDto
{
    public Guid Id { get; set; }
    public Guid BoardId { get; set; }
    public Guid AuthorId { get; set; }
    public string? AuthorName { get; set; }
    public string Title { get; set; } = string.Empty;
    public int Status { get; set; }
    public bool IsTop { get; set; }
    public int ViewCount { get; set; }
    public int ReplyCount { get; set; }
    public int LikeCount { get; set; }
    public int FavoriteCount { get; set; }
    public DateTime? LastReplyAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ForumTopicDetailDto : ForumTopicDto
{
    public string Content { get; set; } = string.Empty;
    public bool Liked { get; set; }
    public bool Favorited { get; set; }
}

public sealed class ForumReplyDto
{
    public Guid Id { get; set; }
    public Guid TopicId { get; set; }
    public Guid UserId { get; set; }
    public string? AuthorName { get; set; }
    public Guid? ParentId { get; set; }
    public Guid? ReplyUserId { get; set; }
    public string Content { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public sealed class ToggleForumResultDto
{
    public bool Active { get; set; }
    public int Count { get; set; }
}

public sealed class SaveForumTopicInput
{
    public Guid? Id { get; set; }
    public Guid BoardId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
}

public sealed class SpacePostDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Content { get; set; } = string.Empty;
    public int Visibility { get; set; }
    public int CommentCount { get; set; }
    public int LikeCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public List<string> Images { get; set; } = [];
}

public sealed class SaveSpacePostInput
{
    public Guid? Id { get; set; }
    public string Content { get; set; } = string.Empty;
    public int Visibility { get; set; }
    public List<string> Images { get; set; } = [];
}

public sealed class UserBriefDto
{
    public Guid Id { get; set; }
    public string? Account { get; set; }
    public string? Nickname { get; set; }
    public string? Avatar { get; set; }
}

/// <summary>点赞/收藏类 toggle 的统一返回：先看 Active，再看 Count。</summary>
public sealed class ToggleResultDto
{
    public bool Active { get; set; }
    public int Count { get; set; }
}

public sealed class VideoCategoryDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
}

public class VideoDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Cover { get; set; }
    public int DurationSeconds { get; set; }
    public Guid AuthorId { get; set; }
    public string? AuthorName { get; set; }
    public Guid? CategoryId { get; set; }
    public DateTime? PublishedAt { get; set; }
    public int PlayCount { get; set; }
    public int LikeCount { get; set; }
    public int FavoriteCount { get; set; }
    public int Status { get; set; }
}

public sealed class VideoDetailDto : VideoDto
{
    public string? Description { get; set; }
    public string VideoUrl { get; set; } = string.Empty;
    public List<string> Tags { get; set; } = [];
    public bool Liked { get; set; }
    public bool Favorited { get; set; }
    public double? ProgressSeconds { get; set; }
}

public sealed class PodcastCategoryDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
}

public class PodcastDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public Guid AuthorId { get; set; }
    public string Author { get; set; } = string.Empty;
    public string? Cover { get; set; }
    public string? Description { get; set; }
    public Guid? CategoryId { get; set; }
    public int EpisodeCount { get; set; }
    public int SubscribeCount { get; set; }
    public bool Subscribed { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class PodcastDetailDto : PodcastDto
{
    public DateTime? PublishedAt { get; set; }
}

public sealed class PodcastEpisodeDto
{
    public Guid Id { get; set; }
    public Guid PodcastId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int DurationSeconds { get; set; }
    public short Status { get; set; }
    public string AudioUrl { get; set; } = string.Empty;
    public string? PublishDate { get; set; }
    public int PlayCount { get; set; }
    public int Sort { get; set; }
}

public sealed class SavePodcastEpisodeInput
{
    public Guid? Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string AudioUrl { get; set; } = string.Empty;
    public int DurationSeconds { get; set; }
    public int Sort { get; set; }
    public short Status { get; set; }
}

/// <summary>跨内容类型的收藏/历史条目；Available=false 表示内容已删除或不可见。</summary>
public sealed class UserContentActivityDto
{
    public string ContentType { get; set; } = string.Empty;
    public Guid ContentId { get; set; }
    public DateTime At { get; set; }
    public bool Available { get; set; }
    public string? Title { get; set; }
    public string? Summary { get; set; }
    public Guid? AuthorId { get; set; }
    public string? AuthorName { get; set; }
    public DateTime? PublishedAt { get; set; }
    public double? ProgressSeconds { get; set; }
    public double? DurationSeconds { get; set; }
}

public sealed class UserContentActivityCountDto
{
    public int TotalCount { get; set; }
    public Dictionary<string, int> ByType { get; set; } = [];
}

public sealed class MallCategoryDto
{
    public Guid Id { get; set; }
    public Guid? ParentId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Icon { get; set; }
    public int Sort { get; set; }
}

public class MallProductDto
{
    public Guid Id { get; set; }
    public Guid CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public Guid? IpId { get; set; }
    public string? IpName { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Subtitle { get; set; }
    public string? Cover { get; set; }
    /// <summary>0=现货 1=预售</summary>
    public int SaleType { get; set; }
    public decimal MinPrice { get; set; }
    public decimal MinMemberPrice { get; set; }
    public decimal MemberDiscountRate { get; set; }
    public decimal? MinDepositAmount { get; set; }
    public int SoldCount { get; set; }
    public bool IsRecommend { get; set; }
    public bool IsNew { get; set; }
    public bool Favorited { get; set; }
}

public sealed class MallSkuDto
{
    public Guid Id { get; set; }
    public string SkuName { get; set; } = string.Empty;
    public string? SpecValuesJson { get; set; }
    public decimal Price { get; set; }
    public decimal MemberPrice { get; set; }
    public decimal MemberDiscountRate { get; set; }
    public decimal? OriginalPrice { get; set; }
    public int AvailableStock { get; set; }
    public int SoldCount { get; set; }
    public decimal? DepositAmount { get; set; }
    public decimal? FinalAmount { get; set; }
    public DateTime? FinalPayStart { get; set; }
    public DateTime? FinalPayEnd { get; set; }
}

public sealed class MallProductDetailDto : MallProductDto
{
    public string? DetailContent { get; set; }
    public List<MallSkuDto> Skus { get; set; } = [];
}

public sealed class MallCartDto
{
    public Guid Id { get; set; }
    public Guid ProductId { get; set; }
    public Guid SkuId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string SkuName { get; set; } = string.Empty;
    public string? Cover { get; set; }
    public decimal Price { get; set; }
    public decimal MemberPrice { get; set; }
    public decimal MemberDiscountRate { get; set; }
    public int Quantity { get; set; }
    public int AvailableStock { get; set; }
    public int SaleType { get; set; }
    public decimal? DepositAmount { get; set; }
}

public sealed class ToggleMallFavoriteDto
{
    public bool Active { get; set; }
}

public sealed class SaveMallCartInput
{
    public Guid SkuId { get; set; }
    public int Quantity { get; set; }
}

public sealed class MallAddressDto
{
    public Guid Id { get; set; }
    public string ReceiverName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public Guid? CountryId { get; set; }
    public string? Country { get; set; }
    public Guid? ProvinceRegionId { get; set; }
    public Guid? CityRegionId { get; set; }
    public Guid? DistrictRegionId { get; set; }
    public string Province { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string? District { get; set; }
    public string Detail { get; set; } = string.Empty;
    public string? PostalCode { get; set; }
    public bool IsDefault { get; set; }
}

public sealed class MallCountryDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
}

public sealed class MallRegionDto
{
    public Guid Id { get; set; }
    public Guid CountryId { get; set; }
    public Guid? ParentId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public short Level { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SaveMallAddressInput
{
    public Guid? Id { get; set; }
    public string ReceiverName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public Guid? CountryId { get; set; }
    public Guid? ProvinceRegionId { get; set; }
    public Guid? CityRegionId { get; set; }
    public Guid? DistrictRegionId { get; set; }
    public string? Province { get; set; }
    public string? City { get; set; }
    public string? District { get; set; }
    public string Detail { get; set; } = string.Empty;
    public string? PostalCode { get; set; }
    public bool IsDefault { get; set; }
}

public sealed class CreateMallOrderItemInput
{
    public Guid SkuId { get; set; }
    public int Quantity { get; set; }
}

public sealed class MallOrderPreviewItemDto
{
    public Guid ProductId { get; set; }
    public Guid SkuId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string SkuName { get; set; } = string.Empty;
    public decimal PayUnitPrice { get; set; }
    public decimal? DepositAmount { get; set; }
    public decimal? FinalAmount { get; set; }
    public int Quantity { get; set; }
    public int AvailableStock { get; set; }
    public decimal TotalAmount { get; set; }
}

public sealed class MallOrderPreviewDto
{
    public string MemberLevel { get; set; } = "normal";
    public decimal MemberDiscountRate { get; set; } = 1m;
    public decimal OriginalAmount { get; set; }
    public decimal MemberDiscountAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal PayableAmount { get; set; }
    public short SaleType { get; set; }
    public DateTime? FinalPayStartAt { get; set; }
    public DateTime? FinalPayEndAt { get; set; }
    public List<MallOrderPreviewItemDto> Items { get; set; } = [];
}

public class MallOrderDto
{
    public Guid Id { get; set; }
    public string OrderNo { get; set; } = string.Empty;
    public decimal OriginalAmount { get; set; }
    public decimal MemberDiscountAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal PayableAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal RefundedAmount { get; set; }
    public short OrderStatus { get; set; }
    public short PaymentStatus { get; set; }
    public short PreorderStatus { get; set; }
    public DateTime? ExpireAt { get; set; }
    public DateTime? FinalPayStartAt { get; set; }
    public DateTime? FinalPayEndAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ShippedAt { get; set; }
    public short? AfterSaleStatus { get; set; }
    public Guid? AfterSaleId { get; set; }
    public List<MallOrderItemDto> Items { get; set; } = [];
}

public sealed class MallOrderItemDto
{
    public Guid ProductId { get; set; }
    public Guid SkuId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string SkuName { get; set; } = string.Empty;
    public decimal PayUnitPrice { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal? DepositAmount { get; set; }
    public decimal? FinalAmount { get; set; }
    public int Quantity { get; set; }
    public decimal TotalAmount { get; set; }
}

public sealed class MallOrderDetailDto : MallOrderDto
{
    public string ReceiverName { get; set; } = string.Empty;
    public string ReceiverPhone { get; set; } = string.Empty;
    public string ReceiverAddress { get; set; } = string.Empty;
    public string? Remark { get; set; }
    public MallDeliveryDto? Delivery { get; set; }
}

public sealed class MallDeliveryDto
{
    public string Company { get; set; } = string.Empty;
    public string TrackingNo { get; set; } = string.Empty;
    public DateTime ShippedAt { get; set; }
}

public class MallAfterSaleDto
{
    public Guid Id { get; set; }
    public string AfterSaleNo { get; set; } = string.Empty;
    public Guid OrderId { get; set; }
    public string OrderNo { get; set; } = string.Empty;
    public short OrderStatus { get; set; }
    public short Type { get; set; }
    public short Status { get; set; }
    public string Reason { get; set; } = string.Empty;
    public decimal RefundAmount { get; set; }
    public string? FirstItemName { get; set; }
    public int ItemCount { get; set; }
    public int TotalQuantity { get; set; }
    public string? AdminRemark { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? HandledAt { get; set; }
    public DateTime? RefundedAt { get; set; }
    public DateTime? CanceledAt { get; set; }
}

public sealed class MallAfterSaleDetailDto : MallAfterSaleDto
{
    public List<MallRefundDto> Refunds { get; set; } = [];
}

public sealed class MallRefundDto
{
    public Guid Id { get; set; }
    public string Provider { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string? TransactionNo { get; set; }
    public DateTime RefundedAt { get; set; }
}

public sealed class CreateMallAfterSaleInput
{
    public string Reason { get; set; } = string.Empty;
}
