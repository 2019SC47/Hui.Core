import type { VideoComment, VideoDanmaku, VideoToggleResult } from '@/api/video';

/** 视频详情页的互动 / 弹幕纯逻辑，从页面里拆出来便于直测，口径对齐 H5 VideoDetailView。 */

/** 同一页里一个视频只计一次播放：下拉刷新、切回重看不该刷计数。首次登记返回 true。 */
export function shouldCountPlay(counted: Set<string>, videoId: string): boolean {
  if (counted.has(videoId)) {
    return false;
  }

  counted.add(videoId);
  return true;
}

/** 点赞 / 收藏切换后直接用服务端返回的 active + count 覆写本地，不重拉详情、不自加自减。 */
export function applyToggleResult<T extends { liked: boolean; favorited: boolean }>(
  video: T,
  kind: 'like' | 'favorite',
  result: VideoToggleResult
): void {
  if (kind === 'like') {
    video.liked = result.active;
    (video as T & { likeCount: number }).likeCount = result.count;
    return;
  }

  video.favorited = result.active;
  (video as T & { favoriteCount: number }).favoriteCount = result.count;
}

/** 评论点赞同理用服务端返回值覆写本行。 */
export function applyCommentLikeResult(comment: VideoComment, result: VideoToggleResult): void {
  comment.liked = result.active;
  comment.likeCount = result.count;
}

/** 弹幕池按 timeSec 升序，播放进度推进时把 [cursor, 到点) 的一段放进轨道；返回新的游标。 */
export function collectDueDanmaku(
  pool: readonly VideoDanmaku[],
  cursor: number,
  currentTime: number
): { items: VideoDanmaku[]; cursor: number } {
  const items: VideoDanmaku[] = [];
  let next = cursor;

  while (next < pool.length && pool[next].timeSec <= currentTime) {
    items.push(pool[next]);
    next += 1;
  }

  return { items, cursor: next };
}

/** 拖动进度条后旧弹幕不再属于当前时间轴：游标定位到第一个还没到点的弹幕。 */
export function seekDanmakuCursor(pool: readonly VideoDanmaku[], currentTime: number): number {
  const index = pool.findIndex((row) => row.timeSec > currentTime);

  return index < 0 ? pool.length : index;
}

/** timeupdate 前进超过阈值或倒退即视为跳转（拖进度条 / 循环重播），需要重排弹幕游标。 */
export function isTimelineJump(previous: number, current: number, threshold = 1.5): boolean {
  return current < previous || current - previous > threshold;
}

/** 服务端删除一级评论会连带整棵回复树，本地按同样的闭包范围移除，不递归漏删。 */
export function removeCommentSubtree(
  list: readonly VideoComment[],
  rootId: string
): VideoComment[] {
  const removed = new Set([rootId]);
  let grew = true;

  while (grew) {
    grew = false;
    for (const item of list) {
      if (item.parentId && removed.has(item.parentId) && !removed.has(item.id)) {
        removed.add(item.id);
        grew = true;
      }
    }
  }

  return list.filter((item) => !removed.has(item.id));
}

/** 续播判定：开头 5 秒内视为没看，剩不到 10 秒视为看完，都不值得打断当前播放位置。 */
export function resolveResumeSeconds(
  progressSeconds: number | null | undefined,
  durationSeconds: number,
  minSeconds = 5,
  keepTailSeconds = 10
): number | null {
  if (progressSeconds == null || durationSeconds <= 0) {
    return null;
  }

  if (progressSeconds <= minSeconds || progressSeconds >= durationSeconds - keepTailSeconds) {
    return null;
  }

  return progressSeconds;
}

/** timeupdate 上报节流：与上次上报点相差达到阈值才再发一次；倒退（拖回前面）同样是新位置。 */
export function shouldReportProgress(lastReported: number, current: number, thresholdSeconds = 10): boolean {
  return Math.abs(current - lastReported) >= thresholdSeconds;
}

/** 暂停 / 离开页面补报一次：与上次上报点几乎没差别时跳过，避免同一位置重复写库。 */
export function shouldReportOnStop(
  lastReported: number | null,
  current: number,
  minDeltaSeconds = 1
): boolean {
  if (lastReported === null) {
    return false;
  }

  return Math.abs(current - lastReported) >= minDeltaSeconds;
}
