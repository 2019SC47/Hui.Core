import { API_PATHS } from '@/config';
import { get, post, del } from '@/utils/request';
import type { PageResult } from '@/api/types';
import { collectMyPodcasts, pickEpisodeById, scanPageCount } from '@/utils/podcast-admin';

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

/** Core 没有「我创建的专辑」端点，只能借全站已发布列表按账号检索，见 listPodcastsCreatedByMe。 */
const MY_SCAN_PAGE_SIZE = 200;
/** 扫描上限：超过就承认列表可能不完整，不让翻页变成无界拉取。 */
const MY_SCAN_MAX_PAGES = 5;

export interface MyPodcastScan {
  items: Podcast[];
  /** 服务端匹配到的条目总数（含别人的专辑），用于说明扫描范围。 */
  scannedTotalCount: number;
  /** false 表示触达扫描上限，界面要提示列表可能不完整。 */
  complete: boolean;
}

/**
 * 我创建的专辑：Core 的列表端点固定只出已发布且不支持按作者筛选，
 * 这里用「登录账号当关键词」把候选压小，再用内联 authorId 精确认领，
 * 逐页扫完匹配集后一次性给出结果，不做假分页。草稿专辑不在数据源里，列不出来。
 */
export async function listPodcastsCreatedByMe(account: string, userId: string): Promise<MyPodcastScan> {
  const first = await listPodcasts({ pageIndex: 1, pageSize: MY_SCAN_PAGE_SIZE, keyword: account });
  const pageCount = scanPageCount(first.totalCount, MY_SCAN_PAGE_SIZE, MY_SCAN_MAX_PAGES);
  const pages: Array<PageResult<Podcast>> = [first];

  for (let pageIndex = 2; pageIndex <= pageCount; pageIndex += 1) {
    pages.push(await listPodcasts({ pageIndex, pageSize: MY_SCAN_PAGE_SIZE, keyword: account }));
  }

  const scannedPages = pages.reduce((count, page) => count + page.items.length, 0);

  return {
    items: collectMyPodcasts(pages, userId),
    scannedTotalCount: first.totalCount,
    complete: scannedPages >= first.totalCount || first.totalCount === 0,
  };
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

/** 删除单集控制器显式 NoContent()，204 空体，按 Promise<void> 处理不读返回值。 */
export function deletePodcastEpisode(podcastId: string, episodeId: string): Promise<void> {
  return del<void>(API_PATHS.podcast.deleteEpisode(podcastId, episodeId));
}

const EPISODE_SCAN_PAGE_SIZE = 100;
const EPISODE_SCAN_MAX_PAGES = 5;

/** Core 没有读单条单集的端点，编辑已有单集只能在专辑的单集分页里按 Id 找回来。 */
export async function findEpisode(podcastId: string, episodeId: string): Promise<PodcastEpisode | null> {
  const pages: Array<PageResult<PodcastEpisode>> = [];
  const first = await listEpisodes(podcastId, 1, EPISODE_SCAN_PAGE_SIZE);

  pages.push(first);

  const pageCount = scanPageCount(first.totalCount, EPISODE_SCAN_PAGE_SIZE, EPISODE_SCAN_MAX_PAGES);
  for (let pageIndex = 2; pageIndex <= pageCount && !pickEpisodeById(pages, episodeId); pageIndex += 1) {
    pages.push(await listEpisodes(podcastId, pageIndex, EPISODE_SCAN_PAGE_SIZE));
  }

  return pickEpisodeById(pages, episodeId);
}
