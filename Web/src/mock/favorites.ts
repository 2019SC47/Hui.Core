import { makeCover, videos } from '@/mock/portal';
import type { FavFolder, FavVideo } from '@/types/portal';

const favTimes = ['今天 09:12', '今天 08:40', '昨天 21:05', '9月24日', '9月22日', '9月18日', '9月12日', '9月6日'];

function item(videoId: number, folderId: number, index: number): FavVideo {
  const video = videos.find((v) => v.id === videoId)!;
  return {
    id: video.id,
    title: video.title,
    cover: video.cover,
    up: video.up,
    duration: video.duration,
    playCount: video.playCount,
    favAt: favTimes[index % favTimes.length],
    folderId,
  };
}

function build(folderId: number, videoIds: number[]): FavVideo[] {
  return videoIds.map((videoId, index) => item(videoId, folderId, index));
}

export const favoriteFolders: FavFolder[] = [
  {
    id: 1,
    name: '默认收藏夹',
    count: 7,
    cover: makeCover(11),
    desc: '随手收藏，什么都有',
    isPublic: false,
    updatedAt: '今天 09:12',
  },
  {
    id: 2,
    name: '前端技术',
    count: 5,
    cover: makeCover(12),
    desc: 'Vue / 工程化 / 源码阅读',
    isPublic: true,
    updatedAt: '昨天 21:05',
  },
  {
    id: 3,
    name: '想看的番剧',
    count: 4,
    cover: makeCover(13),
    desc: '攒着周末一起看',
    isPublic: false,
    updatedAt: '9月22日',
  },
  {
    id: 4,
    name: '下饭视频',
    count: 4,
    cover: makeCover(16),
    desc: '吃饭时看的最短合集',
    isPublic: true,
    updatedAt: '9月18日',
  },
];

export const favoriteItems: Record<number, FavVideo[]> = {
  1: build(1, [1, 5, 10, 17, 25, 34, 42]),
  2: build(2, [17, 22, 30, 36, 44]),
  3: build(3, [2, 12, 22, 39]),
  4: build(4, [8, 16, 19, 35]),
};
