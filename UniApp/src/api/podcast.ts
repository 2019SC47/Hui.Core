import { API_PATHS } from '@/config';
import { get, post, del } from '@/utils/request';
import type { PageResult } from '@/api/types';

/**
 * 对齐 Core/modules/Podcast 用户端 Controller（/api/v1/podcasts）。
 * 浏览与创作（专辑保存、单集保存 / 删除）都在这一组路由上，治理端点 /api/v1/admin/podcast 客户端不调用。
 */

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
  /** 0 草稿、1 已发布、2 已隐藏（管理端下线）。写接口只接受 0/1，2 只在读取时出现。 */
  status: number;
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
  /** 与专辑同一套状态：0 草稿、1 已发布、2 已隐藏（管理端下线）。 */
  status: number;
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

/**
 * 我创建的专辑（含草稿）：Core 的 /api/v1/podcasts 固定只出已发布且没有作者维度筛选，
 * 创作端列表走这个按登录用户过滤的端点，status 就是数据库真实状态。
 * 服务端按 UpdatedAt desc、CreatedAt desc 排序，keyword / categoryId 可直接透传。
 */
export function listMyPodcasts(query: PodcastQuery): Promise<PageResult<Podcast>> {
  return get<PageResult<Podcast>>(API_PATHS.podcast.mine, { ...query });
}

/** 专辑的新建与编辑共用同一个端点：id 为空即新建，返回值的 Guid 就是专辑 Id。 */
export interface SavePodcastInput {
  id?: string;
  title: string;
  cover?: string;
  description?: string;
  categoryId?: string;
  status: number;
}

/** 单集同理，id 为空即在该专辑下新增；audioUrl 必填，时长与排序是普通 int 无服务端上限。 */
export interface SavePodcastEpisodeInput {
  id?: string;
  title: string;
  description?: string;
  audioUrl: string;
  durationSeconds: number;
  sort: number;
  status: number;
}

/** 控制器是 Task<Guid>，成功回 200 + 裸 GUID 字符串，不是对象。 */
export function savePodcast(input: SavePodcastInput): Promise<string> {
  return post<string>(API_PATHS.podcast.save, { ...input });
}

export function savePodcastEpisode(podcastId: string, input: SavePodcastEpisodeInput): Promise<string> {
  return post<string>(API_PATHS.podcast.saveEpisode(podcastId), { ...input });
}

/** 删除单集是 SuccessAsync：200 + data null；专辑不存在或非本人会被服务端拒绝，单集不存在时静默返回，幂等。 */
export function deletePodcastEpisode(podcastId: string, episodeId: string): Promise<void> {
  return del<void>(API_PATHS.podcast.deleteEpisode(podcastId, episodeId));
}

/**
 * 读单条单集：Core 10-03 补的端点，编辑已有单集不再扫整本专辑的分页。
 * 未发布的单集只有专辑作者能读到，其他人或不存在都是 404（SuccessOrNotFound）。
 */
export function getEpisode(podcastId: string, episodeId: string): Promise<PodcastEpisode> {
  return get<PodcastEpisode>(API_PATHS.podcast.episode(podcastId, episodeId));
}
