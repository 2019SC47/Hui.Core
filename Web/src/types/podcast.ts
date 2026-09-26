import type { PageResult } from './api';

export interface PodcastCategoryDto {
  id: string;
  name: string;
  sort: number;
}

export interface PodcastQuery {
  pageIndex?: number;
  pageSize?: number;
  categoryId?: string;
  keyword?: string;
}

export interface PodcastDto {
  id: string;
  title: string;
  authorId: string;
  author: string;
  cover: string | null;
  description: string | null;
  categoryId: string | null;
  episodeCount: number;
  subscribeCount: number;
  subscribed: boolean;
  updatedAt: string | null;
}

export interface PodcastDetailDto extends PodcastDto {
  publishedAt: string | null;
}

export interface PodcastEpisodeQuery {
  pageIndex?: number;
  pageSize?: number;
}

export interface PodcastEpisodeDto {
  id: string;
  podcastId: string;
  title: string;
  description: string | null;
  durationSeconds: number;
  audioUrl: string;
  publishDate: string | null;
  playCount: number;
  sort: number;
}

export interface SavePodcastInput {
  id?: string;
  title: string;
  cover?: string | null;
  description?: string | null;
  categoryId?: string | null;
  status?: number;
}

export interface SavePodcastEpisodeInput {
  id?: string;
  title: string;
  description?: string | null;
  audioUrl: string;
  durationSeconds: number;
  sort?: number;
  status?: number;
}

export interface TogglePodcastSubscribeDto {
  active: boolean;
  count: number;
}
