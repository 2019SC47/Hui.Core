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
  playCount: number;
  danmakuCount: number;
  categoryId: string;
}

export interface HotSearchWord {
  id: number;
  keyword: string;
  hot: number;
}
