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
  /** Draft(0) / Published(1) / Hidden(2)；Hidden 只在读取 DTO 出现，用户端保存不接受 */
  status: number;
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
  /** 与专辑同一套取值；未发布单集只有作者本人读得到 */
  status: number;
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

/** POST /v1/podcasts/save 入参：Id 省略即新建，服务端返回裸 GUID；Title 上限 200、Cover 上限 1024 */
export interface SavePodcastInputDto {
  id?: string;
  title: string;
  cover?: string;
  description?: string;
  categoryId?: string;
  /** 只接受 Draft(0) / Published(1)，Hidden 会被服务端拒绝 */
  status: number;
}

/** POST /v1/podcasts/{id}/episodes/save 入参：Id 省略即在该专辑下新建；AudioUrl 必填且上限 1024 */
export interface SavePodcastEpisodeInputDto {
  id?: string;
  title: string;
  description?: string;
  audioUrl: string;
  /** 服务端拒绝负数；播放器取不到时长时按 0 保存 */
  durationSeconds: number;
  sort: number;
  status: number;
}
