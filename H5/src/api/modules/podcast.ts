import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  PodcastCategoryDto,
  PodcastDetailDto,
  PodcastDto,
  PodcastEpisodeDto,
  PodcastQueryInput,
  TogglePodcastSubscribeDto,
} from '@/types/podcast';

/** 对齐 Core/modules/Podcast 用户端 Controller（/api/v1/podcasts）；专辑与单集的创作端保存暂未接，治理端点在 /api/v1/admin/podcast */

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
