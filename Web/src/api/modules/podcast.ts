import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  PodcastCategoryDto,
  PodcastDetailDto,
  PodcastDto,
  PodcastEpisodeDto,
  PodcastEpisodeQuery,
  PodcastQuery,
  SavePodcastEpisodeInput,
  SavePodcastInput,
  TogglePodcastSubscribeDto,
} from '@/types/podcast';

/**
 * 对齐 Core/modules/Podcast 用户端 Controller（/api/v1/podcasts）
 */

export async function getPodcastCategories(): Promise<PodcastCategoryDto[]> {
  return await http.get<PodcastCategoryDto[], PodcastCategoryDto[]>('/v1/podcasts/categories');
}

export async function getPodcasts(input: PodcastQuery = {}): Promise<PageResult<PodcastDto>> {
  return await http.get<PageResult<PodcastDto>, PageResult<PodcastDto>>('/v1/podcasts', {
    params: input,
  });
}

export async function getPodcast(id: string): Promise<PodcastDetailDto> {
  return await http.get<PodcastDetailDto, PodcastDetailDto>(`/v1/podcasts/${id}`);
}

export async function getPodcastEpisodes(
  id: string,
  input: PodcastEpisodeQuery = {},
): Promise<PageResult<PodcastEpisodeDto>> {
  return await http.get<PageResult<PodcastEpisodeDto>, PageResult<PodcastEpisodeDto>>(
    `/v1/podcasts/${id}/episodes`,
    { params: input },
  );
}

export async function savePodcast(input: SavePodcastInput): Promise<string> {
  return await http.post<string, string>('/v1/podcasts/save', input);
}

export async function savePodcastEpisode(
  id: string,
  input: SavePodcastEpisodeInput,
): Promise<string> {
  return await http.post<string, string>(`/v1/podcasts/${id}/episodes/save`, input);
}

export async function deletePodcastEpisode(id: string, episodeId: string): Promise<void> {
  await http.delete<void, void>(`/v1/podcasts/${id}/episodes/${episodeId}`);
}

export async function addPodcastEpisodePlay(id: string): Promise<void> {
  await http.post<void, void>(`/v1/podcasts/episodes/${id}/play`);
}

export async function togglePodcastSubscribe(id: string): Promise<TogglePodcastSubscribeDto> {
  return await http.post<TogglePodcastSubscribeDto, TogglePodcastSubscribeDto>(
    `/v1/podcasts/${id}/subscribe`,
  );
}

export async function getSubscribedPodcasts(
  input: { pageIndex?: number; pageSize?: number } = {},
): Promise<PageResult<PodcastDto>> {
  return await http.get<PageResult<PodcastDto>, PageResult<PodcastDto>>('/v1/podcasts/subscriptions', {
    params: input,
  });
}
