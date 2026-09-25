export interface Category {
  id: string;
  name: string;
}

export interface Banner {
  id: number;
  title: string;
  image: string;
  color: string;
}

export interface VideoItem {
  id: number;
  title: string;
  cover: string;
  duration: string;
  up: string;
  publishDate: string;
  playCount: number;
  danmakuCount: number;
  likeCount: number;
  categoryId: string;
}

export interface HotSearchWord {
  id: number;
  keyword: string;
  hot: number;
}

export interface RankItem {
  id: number;
  title: string;
  heat: number;
}

export interface LiveRoom {
  id: number;
  title: string;
  anchor: string;
  viewers: number;
  cover: string;
}

export interface ChannelEntry {
  id: string;
  name: string;
}
