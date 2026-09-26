import { API_PATHS } from '@/config';
import { get, post } from '@/utils/request';
import type { PageResult } from '@/api/types';

/** 对齐 Core/modules/Podcast 用户端 Controller（/api/v1/podcasts）；创作与治理端点在 /api/v1/admin/podcasts，客户端不调用。 */

/** Core 的播客分类，只出启用项且按 sort 升序，匿名可读。 */
export interface PodcastCategory {
  id: string;
  name: string;
  sort: number;
}

/** keyword / categoryId 为空时整个省略（请求层会剔除空串），不能传空值。 */
export interface PodcastQuery {
  pageIndex: number;
  pageSize: number;
  categoryId?: string;
  keyword?: string;
}

export interface Podcast {
  id: string;
  title: string;
  authorId: string;
  /** Core 直接给显示名（昵称 → 姓名 → 账号），这个 DTO 没有头像字段。 */
  author: string;
  cover: string | null;
  description: string | null;
  categoryId: string | null;
  episodeCount: number;
  subscribeCount: number;
  /** 未登录时 Core 恒回 false，不能当作真实的「未订阅」状态展示。 */
  subscribed: boolean;
  /** Core 取 UpdatedAt ?? PublishedAt ?? CreatedAt 的兜底值，从没更新过的专辑这里其实是创建时间。 */
  updatedAt: string | null;
}

export interface PodcastDetail extends Podcast {
  publishedAt: string | null;
}

/** 单集按 sort → publishedAt（NULLS FIRST）→ createdAt 倒序。 */
export interface PodcastEpisode {
  id: string;
  podcastId: string;
  title: string;
  description: string | null;
  durationSeconds: number;
  /** 站内相对路径，拼 API_BASE_URL 后才能给播放器用。 */
  audioUrl: string;
  publishDate: string | null;
  playCount: number;
  sort: number;
}

/** 订阅切换返回最新状态与总数，用它覆写本地值，不重拉详情。 */
export interface TogglePodcastSubscribeResult {
  active: boolean;
  count: number;
}

export function listPodcastCategories(): Promise<PodcastCategory[]> {
  return get<PodcastCategory[]>(API_PATHS.podcast.categories);
}

/** 列表只出已发布专辑，按 UpdatedAt 倒序（Postgres NULLS FIRST）。 */
export function listPodcasts(query: PodcastQuery): Promise<PageResult<Podcast>> {
  return get<PageResult<Podcast>>(API_PATHS.podcast.list, { ...query });
}

/** 草稿专辑匿名 404，仅作者本人可读，Core 按登录态放行。 */
export function getPodcast(id: string): Promise<PodcastDetail> {
  return get<PodcastDetail>(API_PATHS.podcast.detail(id));
}

export function listEpisodes(
  podcastId: string,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<PodcastEpisode>> {
  return get<PageResult<PodcastEpisode>>(API_PATHS.podcast.episodes(podcastId), { pageIndex, pageSize });
}

/** 匿名可写的统计端点，只对已发布单集累加（未发布 400），失败不应打断播放。 */
export function addEpisodePlay(episodeId: string): Promise<void> {
  return post<void>(API_PATHS.podcast.play(episodeId));
}

/** 端点 [Authorize]，未登录会 401，调用方先过 requireLogin。 */
export function toggleSubscribe(id: string): Promise<TogglePodcastSubscribeResult> {
  return post<TogglePodcastSubscribeResult>(API_PATHS.podcast.subscribe(id));
}

/** 端点 [Authorize] 且只有分页参数，没有 keyword / categoryId，未登录不要发这个请求。 */
export function listSubscriptions(pageIndex: number, pageSize: number): Promise<PageResult<Podcast>> {
  return get<PageResult<Podcast>>(API_PATHS.podcast.subscriptions, { pageIndex, pageSize });
}
