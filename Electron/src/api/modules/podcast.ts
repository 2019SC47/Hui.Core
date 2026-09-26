import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type { PodcastDetailDto, PodcastDto, PodcastEpisodeDto, PodcastQuery } from '@/types/media';

/** 对齐 Core/modules/Podcast 用户端 Controller（api/v1/podcasts） */

export async function getPodcasts(input: PodcastQuery): Promise<PageResult<PodcastDto>> {
  return await http.get<PageResult<PodcastDto>, PageResult<PodcastDto>>('/v1/podcasts', {
    params: input,
  });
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

export async function toggleSubscribe(
  podcastId: string,
): Promise<{ active: boolean; count: number }> {
  return await http.post<{ active: boolean; count: number }, { active: boolean; count: number }>(
    `/v1/podcasts/${podcastId}/subscribe`,
  );
}
