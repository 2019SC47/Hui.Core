import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  PodcastCategoryDto,
  PodcastDetailDto,
  PodcastDto,
  PodcastEpisodeDto,
  PodcastEpisodeQuery,
  PodcastQuery,
  TogglePodcastSubscribeDto,
} from '@/types/media';

/** 对齐 Core/modules/Podcast 用户端 Controller（/api/v1/podcasts） */

export async function getCategories(): Promise<PodcastCategoryDto[]> {
  return await http.get<PodcastCategoryDto[], PodcastCategoryDto[]>('/v1/podcasts/categories');
}

export async function getPodcasts(input: PodcastQuery): Promise<PageResult<PodcastDto>> {
  return await http.get<PageResult<PodcastDto>, PageResult<PodcastDto>>('/v1/podcasts', {
    params: input,
  });
}

/** 我的订阅：需要登录，匿名调用会 401 */
export async function getSubscriptions(
  input: PodcastEpisodeQuery = {},
): Promise<PageResult<PodcastDto>> {
  return await http.get<PageResult<PodcastDto>, PageResult<PodcastDto>>(
    '/v1/podcasts/subscriptions',
    { params: input },
  );
}

export async function getPodcast(id: string): Promise<PodcastDetailDto> {
  return await http.get<PodcastDetailDto, PodcastDetailDto>(`/v1/podcasts/${id}`);
}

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

/** 单集播放计数，播放失败不影响收听 */
export async function addEpisodePlay(episodeId: string): Promise<void> {
  await http.post<void, void>(`/v1/podcasts/episodes/${episodeId}/play`);
}

export async function toggleSubscribe(podcastId: string): Promise<TogglePodcastSubscribeDto> {
  return await http.post<TogglePodcastSubscribeDto, TogglePodcastSubscribeDto>(
    `/v1/podcasts/${podcastId}/subscribe`,
  );
}
