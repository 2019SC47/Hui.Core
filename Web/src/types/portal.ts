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

export interface MessageItem {
  id: number;
  type: 'reply' | 'mention' | 'like' | 'system';
  from: string;
  color: string;
  content: string;
  time: string;
  unread: boolean;
}

export interface DynamicItem {
  id: number;
  up: string;
  color: string;
  action: string;
  time: string;
  content: string;
  videoTitle?: string;
  videoCover?: string;
  playCount?: number;
}

export interface HistoryItem {
  id: number;
  title: string;
  cover: string;
  up: string;
  progress: number;
  watchedAt: string;
}

export interface FavFolder {
  id: number;
  name: string;
  count: number;
  cover: string;
}

export interface FavVideo {
  id: number;
  title: string;
  cover: string;
  up: string;
}

export interface VipBenefit {
  id: number;
  icon: string;
  title: string;
  desc: string;
}

export interface CreatorStats {
  playCount: number;
  fanCount: number;
  likeCount: number;
  coinCount: number;
}

export interface CreatorVideo {
  id: number;
  title: string;
  playCount: number;
  likeCount: number;
  status: '已发布' | '审核中' | '草稿';
}

export interface RecommendUp {
  id: number;
  name: string;
  color: string;
  fans: string;
  sign: string;
}
