/** 与 Core/modules/Podcast 用户端 Controller（/api/v1/podcasts）一一对应；治理走 /api/v1/admin/podcasts，H5 不调用 */

/** Core 的 podcast_category，只出启用项 */
export interface PodcastCategoryDto {
  id: string;
  name: string;
  sort: number;
}

export interface PodcastQueryInput {
  pageIndex?: number;
  pageSize?: number;
  categoryId?: string;
  keyword?: string;
}

export interface PodcastDto {
  id: string;
  title: string;
  authorId: string;
  /** Core 直接给显示名（昵称 → 姓名 → 账号），这个 DTO 没有头像字段 */
  author: string;
  cover: string | null;
  description: string | null;
  categoryId: string | null;
  episodeCount: number;
  subscribeCount: number;
  /** 未登录时 Core 恒回 false */
  subscribed: boolean;
  /** 最后更新时间：Core 取 UpdatedAt ?? PublishedAt ?? CreatedAt */
  updatedAt: string | null;
}

export interface PodcastDetailDto extends PodcastDto {
  publishedAt: string | null;
}

export interface PodcastEpisodeDto {
  id: string;
  podcastId: string;
  title: string;
  description: string | null;
  durationSeconds: number;
  audioUrl: string;
  publishDate: string | null;
  playCount: number;
  sort: number;
}

/** POST /api/v1/podcasts/{id}/subscribe 返回切换后的状态与订阅数 */
export interface TogglePodcastSubscribeDto {
  active: boolean;
  count: number;
}
