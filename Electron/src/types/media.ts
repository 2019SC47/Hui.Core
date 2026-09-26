/** Podcast 播客单集与专辑；Core 暂无 Podcast 模块，字段对齐 Web 端 mock 契约，接口落地后替换数据源 */

export interface PodcastEpisode {
  id: number;
  title: string;
  /** mm:ss */
  duration: string;
  publishDate: string;
  playCount: number;
}

export interface PodcastItem {
  id: number;
  title: string;
  author: string;
  cover: string;
  desc: string;
  categoryId: string;
  episodeCount: number;
  updatedAt: string;
}
