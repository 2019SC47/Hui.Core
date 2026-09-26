import type { Podcast, TogglePodcastSubscribeResult } from '@/api/podcast';

/** 同一页里一集只计一次播放：拖动进度、切回重听不该刷计数。首次登记返回 true。 */
export function shouldCountPlay(counted: Set<string>, episodeId: string): boolean {
  if (counted.has(episodeId)) {
    return false;
  }

  counted.add(episodeId);
  return true;
}

/** 订阅切换后直接用服务端返回值覆写本地状态与计数，避免重拉详情造成列表与详情不一致。 */
export function applySubscribeResult(podcast: Podcast, result: TogglePodcastSubscribeResult): void {
  podcast.subscribed = result.active;
  podcast.subscribeCount = result.count;
}
