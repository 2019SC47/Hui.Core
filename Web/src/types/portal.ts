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
  id: number | string;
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

/** 视频详情在列表字段外补充的 mock 字段（M7，暂无 Core Video 模块） */
export interface VideoDetail extends VideoItem {
  desc: string;
  tags: string[];
}

export interface PodcastEpisode {
  id: number;
  title: string;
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

/** 视频 / 播客 mock 评论：无真实用户体系，直接带昵称 */
export interface MediaComment {
  id: string;
  author: string;
  parentId: string | null;
  content: string;
  createdAt: string;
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
  subType: string;
  from: string;
  color: string;
  content: string;
  target?: string;
  quote?: string;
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

/** 收藏夹：desc / isPublic / updatedAt 为收藏夹页专用，顶栏 FavPanel 只用前四个字段 */
export interface FavFolder {
  id: number | string;
  name: string;
  count: number;
  cover: string;
  desc?: string;
  isPublic?: boolean;
  updatedAt?: string;
}

export interface FavVideo {
  id: number | string;
  title: string;
  cover: string;
  up: string;
  duration?: string;
  playCount?: number;
  favAt?: string;
  folderId?: number | string;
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

/** 我发出的回复：targetType 决定跳转到视频 / 博客 / 论坛 / 动态 */
export interface MyReply {
  id: number;
  targetType: 'video' | 'blog' | 'forum' | 'dynamic';
  targetTitle: string;
  targetAuthor: string;
  content: string;
  likeCount: number;
  replyCount: number;
  createdAt: string;
}

/** 草稿箱条目：status 区分未提交与审核退回 */
export interface DraftItem {
  id: number;
  type: 'video' | 'blog' | 'dynamic';
  title: string;
  cover: string;
  summary: string;
  status: '未提交' | '已退回';
  reason?: string;
  updatedAt: string;
}

export interface RecommendUp {
  id: number;
  name: string;
  color: string;
  fans: string;
  sign: string;
}
