import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  PodcastCategoryDto,
  PodcastDetailDto,
  PodcastDto,
  PodcastEpisodeDto,
  PodcastQueryInput,
  SavePodcastEpisodeInputDto,
  SavePodcastInputDto,
  TogglePodcastSubscribeDto,
} from '@/types/podcast';
import { collectMyPodcasts, pickEpisodeById, scanPageCount } from '@/utils/podcastAdmin';

/** 对齐 Core/modules/Podcast 用户端 Controller（/api/v1/podcasts）；治理端点在 /api/v1/admin/podcast，客户端不调用 */

/** 分类只出启用项，匿名可读 */
export async function getCategories(): Promise<PodcastCategoryDto[]> {
  return await http.get<PodcastCategoryDto[], PodcastCategoryDto[]>('/v1/podcasts/categories');
}

/** 列表只出已发布专辑，按最后更新时间倒序；subscribed 需要登录态 */
export async function getPodcasts(input: PodcastQueryInput): Promise<PageResult<PodcastDto>> {
  return await http.get<PageResult<PodcastDto>, PageResult<PodcastDto>>('/v1/podcasts', {
    params: input,
  });
}

/** 草稿专辑只有创作者本人能读到，Core 按登录态放行 */
export async function getPodcast(id: string): Promise<PodcastDetailDto> {
  return await http.get<PodcastDetailDto, PodcastDetailDto>(`/v1/podcasts/${id}`);
}

/** 单集按 sort 倒序、同 sort 按发布时间倒序分页 */
export async function getEpisodes(
  podcastId: string,
  pageIndex: number,
  pageSize: number,
): Promise<PageResult<PodcastEpisodeDto>> {
  return await http.get<PageResult<PodcastEpisodeDto>, PageResult<PodcastEpisodeDto>>(
    `/v1/podcasts/${podcastId}/episodes`,
    { params: { pageIndex, pageSize } },
  );
}

export async function toggleSubscribe(id: string): Promise<TogglePodcastSubscribeDto> {
  return await http.post<TogglePodcastSubscribeDto, TogglePodcastSubscribeDto>(
    `/v1/podcasts/${id}/subscribe`,
  );
}

export async function getSubscriptions(
  pageIndex: number,
  pageSize: number,
): Promise<PageResult<PodcastDto>> {
  return await http.get<PageResult<PodcastDto>, PageResult<PodcastDto>>(
    '/v1/podcasts/subscriptions',
    { params: { pageIndex, pageSize } },
  );
}

/** 播放计数是匿名可写的统计端点，失败不应打断播放 */
export async function addEpisodePlay(episodeId: string): Promise<void> {
  await http.post<void, void>(`/v1/podcasts/episodes/${episodeId}/play`);
}

/**
 * 专辑新建与编辑共用同一端点（Task<Guid> → 200 + 裸 GUID 字符串，不是对象）。
 * 更新分支整列覆盖 CategoryId / Title / Cover / Description / Status，编辑前必须先拉详情回填整张表单。
 */
export async function savePodcast(input: SavePodcastInputDto): Promise<string> {
  return await http.post<string, string>('/v1/podcasts/save', input);
}

/** 单集新建与编辑共用同一端点；新建时服务端累加专辑的 EpisodeCount，保存后列表要重拉不要本地拼数。 */
export async function savePodcastEpisode(
  podcastId: string,
  input: SavePodcastEpisodeInputDto,
): Promise<string> {
  return await http.post<string, string>(`/v1/podcasts/${podcastId}/episodes/save`, input);
}

/** 删除单集控制器显式 NoContent()（204 空体），按 void 收；单集不存在时服务端静默返回，幂等。 */
export async function deletePodcastEpisode(podcastId: string, episodeId: string): Promise<void> {
  await http.delete<void, void>(`/v1/podcasts/${podcastId}/episodes/${episodeId}`);
}

const EPISODE_SCAN_PAGE_SIZE = 100;
const EPISODE_SCAN_MAX_PAGES = 5;

/** Core 没有读单条单集的端点，编辑既有单集只能在专辑的单集分页里按 Id 找回；触顶仍未命中就返回 null。 */
export async function findEpisode(
  podcastId: string,
  episodeId: string,
): Promise<PodcastEpisodeDto | null> {
  const pages: Array<PageResult<PodcastEpisodeDto>> = [];
  const first = await getEpisodes(podcastId, 1, EPISODE_SCAN_PAGE_SIZE);

  pages.push(first);

  const pageCount = scanPageCount(first.totalCount, EPISODE_SCAN_PAGE_SIZE, EPISODE_SCAN_MAX_PAGES);
  for (let pageIndex = 2; pageIndex <= pageCount; pageIndex += 1) {
    if (pickEpisodeById(pages, episodeId)) {
      break;
    }
    pages.push(await getEpisodes(podcastId, pageIndex, EPISODE_SCAN_PAGE_SIZE));
  }

  return pickEpisodeById(pages, episodeId);
}

const MY_SCAN_PAGE_SIZE = 200;
const MY_SCAN_MAX_PAGES = 5;

export interface CreatedPodcastScan {
  items: PodcastDto[];
  /** false 表示触达扫描上限，界面要提示列表可能不完整 */
  complete: boolean;
}

/**
 * 我创建的专辑：Core 的 GET /podcasts 固定只出已发布，且 PodcastQuery 没有作者维度筛选，
 * 这里用登录账号当关键词压缩候选（服务端 keyword 匹配 account / 昵称），再用内联 authorId 精确认领。
 * 逐页扫完匹配集后一次性给出结果，不做假分页；草稿不进全站列表，这个数据源列不出来。
 */
export async function getCreatedPodcasts(
  account: string,
  userId: string,
): Promise<CreatedPodcastScan> {
  const first = await getPodcasts({ pageIndex: 1, pageSize: MY_SCAN_PAGE_SIZE, keyword: account });
  const pageCount = scanPageCount(first.totalCount, MY_SCAN_PAGE_SIZE, MY_SCAN_MAX_PAGES);
  const pages: Array<PageResult<PodcastDto>> = [first];

  for (let pageIndex = 2; pageIndex <= pageCount; pageIndex += 1) {
    pages.push(await getPodcasts({ pageIndex, pageSize: MY_SCAN_PAGE_SIZE, keyword: account }));
  }

  const scanned = pages.reduce((count, page) => count + page.items.length, 0);

  return {
    items: collectMyPodcasts(pages, userId),
    complete: scanned >= first.totalCount || first.totalCount === 0,
  };
}
