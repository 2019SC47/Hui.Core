import type { PodcastEpisode, PodcastItem } from '@/types/media';

/**
 * Podcast mock（Core 暂无 Podcast 模块，与 Web 端 M7 同源做法）。
 * 封面一律本地 SVG data URI，不依赖外链图床；接口落地后仅替换数据来源。
 */

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function makePodcastCover(seed: number): string {
  const palettes: Array<[string, string]> = [
    ['#fb7299', '#fc9dbb'],
    ['#23ade5', '#7cc9f2'],
    ['#a06df2', '#c49ef8'],
    ['#23c5a0', '#7edcc4'],
    ['#f5a623', '#f8c975'],
  ];
  const [from, to] = palettes[seed % palettes.length];
  return svgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="320" height="320" fill="url(#g)"/><circle cx="160" cy="150" r="72" fill="#ffffff" opacity="0.22"/><rect x="112" y="132" width="96" height="96" rx="48" fill="#ffffff" opacity="0.55"/><circle cx="160" cy="180" r="18" fill="${from}"/></svg>`,
  );
}

const podcastDefs: Array<{ title: string; author: string; categoryId: string; desc: string }> = [
  { title: '深夜技术电波', author: '码农老张', categoryId: 'tech', desc: '聊工程、聊架构，也聊加班以外的生活。' },
  { title: '厨房里的物理学', author: '料理猫', categoryId: 'food', desc: '用一口锅解释一堆物理现象。' },
  { title: '独立游戏观察', author: '像素旅人', categoryId: 'game', desc: '每周聊一款值得注意的独立游戏。' },
  { title: '城市漫游指南', author: '走路的人', categoryId: 'vlog', desc: '用脚步丈量一座城市的边角。' },
  { title: '电影深读', author: '银幕背面', categoryId: 'cine', desc: '拆解叙事结构，不剧透地聊电影。' },
  { title: '设计一小时', author: '排版松鼠', categoryId: 'knowledge', desc: '设计师的日常与坑。' },
];

export const podcasts: PodcastItem[] = podcastDefs.map((item, index) => ({
  id: index + 1,
  title: item.title,
  author: item.author,
  cover: makePodcastCover(index),
  desc: item.desc,
  categoryId: item.categoryId,
  episodeCount: 6 + index,
  updatedAt: `2026-09-${String(12 + index).padStart(2, '0')}`,
}));

const episodeTitles = [
  '开场：我们为什么做这档节目',
  '从零开始的第一步',
  '那些踩过的坑',
  '和听众聊聊反馈',
  '番外：幕后花絮',
  '进阶：把事情做深',
  '年度回顾',
  '下一季预告',
];

function makeEpisodes(podcastId: number, count: number): PodcastEpisode[] {
  return Array.from({ length: count }, (_, index) => ({
    id: podcastId * 100 + index + 1,
    title: `${String(index + 1).padStart(2, '0')} ${episodeTitles[index % episodeTitles.length]}`,
    duration: `${28 + index * 4}:${String(10 + index * 3).padStart(2, '0')}`,
    publishDate: `2026-0${(index % 8) + 1}-${String((index % 27) + 1).padStart(2, '0')}`,
    playCount: 1200 + index * 730,
  }));
}

export const podcastEpisodes: Record<number, PodcastEpisode[]> = Object.fromEntries(
  podcasts.map((podcast) => [podcast.id, makeEpisodes(podcast.id, podcast.episodeCount)]),
);

export function findPodcast(id: number): PodcastItem | undefined {
  return podcasts.find((item) => item.id === id);
}
