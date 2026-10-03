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

/**
 * 我创建的专辑（含草稿）：Core 的 /podcasts 固定只出已发布且没有作者维度筛选，
 * 创作端列表用这个端点，服务端按登录用户过滤，status 就是数据库真实状态。
 */
export async function getMyPodcasts(input: PodcastQueryInput): Promise<PageResult<PodcastDto>> {
  return await http.get<PageResult<PodcastDto>, PageResult<PodcastDto>>('/v1/podcasts/mine', {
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

/** 删除单集是 ApiResponse<object?>（200，data 为 null）；单集不存在时服务端静默返回，幂等。 */
export async function deletePodcastEpisode(podcastId: string, episodeId: string): Promise<void> {
  await http.delete<void, void>(`/v1/podcasts/${podcastId}/episodes/${episodeId}`);
}

/** 单集不存在、或属于别人的未发布单集时，Core 走 SuccessOrNotFound 返回 404 */
export async function getEpisode(
  podcastId: string,
  episodeId: string,
): Promise<PodcastEpisodeDto> {
  return await http.get<PodcastEpisodeDto, PodcastEpisodeDto>(
    `/v1/podcasts/${podcastId}/episodes/${episodeId}`,
  );
}
